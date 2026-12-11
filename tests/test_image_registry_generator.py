#!/usr/bin/env python3
"""Focused, isolated regression tests for both image registry generators.

Run with: python3 -B -m unittest discover -s tests -p 'test_image_registry_generator.py'
All image inputs and generated outputs are synthetic and confined to a temporary directory.
"""
from __future__ import annotations

import contextlib
import hashlib
import importlib.util
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

sys.dont_write_bytecode = True
REPOSITORY = Path(__file__).resolve().parents[1]


def load_script(name):
    path = REPOSITORY / 'scripts' / name
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_site_data(path):
    text = path.read_text(encoding='utf-8')
    return json.loads(text.split('const SITE_IMAGE_DATA = ', 1)[1].split(' as const satisfies', 1)[0])


def read_delivery_data(path):
    text = path.read_text(encoding='utf-8')
    return json.loads(text.split('export const IMAGE_DELIVERY_ASSETS = ', 1)[1].split(' as const satisfies', 1)[0])


class ImageRegistryGeneratorTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='moyera-image-generator-')
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        for directory in ('public/images/optimized', 'docs', 'lib', 'components'):
            (self.root / directory).mkdir(parents=True)
        (self.root / 'components/MotionMedia.tsx').write_text('// isolated fixture\n', encoding='utf-8')
        self.site = load_script('prepare-site-images.py')
        self.site.ROOT = self.root
        # Map even absolute upload inputs to synthetic files inside the fixture.
        self.site.input_path = self.fixture_input_path
        self.spec = next(item for item in self.site.ASSETS if item['role'] == 'leadership-lab')
        self.legacy = next(item for item in self.site.ASSETS
                           if item['role'] == 'legacy-ai-digital-leadership-lab')
        for variant in self.spec['approvedVariants']:
            width = variant['width']
            height = round(1280 * width / 1920)
            for extension in ('webp', 'jpg'):
                self.make_image(self.site.input_path(variant[extension]), (width, height), extension)
        self.sources = [self.site.input_path(variant[ext])
                        for variant in self.spec['approvedVariants'] for ext in ('webp', 'jpg')]

    def fixture_input_path(self, source):
        if source.startswith('/home/'):
            return self.root / 'external' / source.lstrip('/')
        return self.root / 'public' / source.lstrip('/')

    def make_image(self, path, size=(40, 30), extension=None, *, transparent=False):
        path.parent.mkdir(parents=True, exist_ok=True)
        extension = extension or path.suffix.lstrip('.').lower()
        fmt = {'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[extension]
        mode = 'RGBA' if transparent else 'RGB'
        colour = (80, 30, 100, 128) if transparent else (80, 30, 100)
        Image.new(mode, size, colour).save(path, format=fmt)

    def responsive(self):
        module = load_script('prepare-responsive-images.py')
        module.ROOT = self.root
        module.DEST = self.root / 'public/images/optimized'
        module.BASE = {'ASSETS': self.site.ASSETS,
                       'approved_variants': self.site.approved_variants,
                       'input_path': self.site.input_path,
                       'colour_image': self.site.colour_image}
        return module

    def test_selected_and_legacy_role_specs(self):
        roles = [item['role'] for item in self.site.ASSETS]
        self.assertEqual(len(roles), len(set(roles)))
        self.assertNotIn('project-implementation', roles)
        self.assertEqual(self.spec['input'], '/images/moyera-london-project-implementation-change-adoption.webp')
        self.assertEqual(self.spec['alt'],
                         'Colleagues collaborating at a whiteboard on project implementation and change adoption')
        self.assertIn('programme-leadership-lab', self.spec['aliases'])
        self.assertIn('project-implementation-change-adoption', self.spec['aliases'])
        self.assertEqual(self.spec['approvedSize'], [1920, 1280])
        self.assertEqual([item['width'] for item in self.spec['approvedVariants']], [768, 1280, 1920])
        self.assertEqual(self.legacy['input'],
                         '/manus-storage/pexels-ninthgrid-2149521550-30688593-clean-crop_da6db571.webp')
        self.assertEqual(self.legacy['basename'], 'moyera-london-ai-digital-leadership-lab')
        self.assertEqual(self.legacy['alt'], 'Leaders discussing AI and digital strategy in a small group')
        self.assertEqual(self.legacy['aliases'], ['/brand/pexels-ninthgrid-2149521550-30688593-clean-crop.webp'])
        self.assertNotIn('programme-leadership-lab', self.legacy['aliases'])

    def test_site_registry_preserves_both_roles_and_approved_bytes(self):
        before = {path: sha(path) for path in self.sources}
        # A non-banner card may retain its explicit approved 1920px exception.
        spec = dict(self.spec, banner=False)
        selected = self.site.transform(spec)
        self.assertEqual(selected['role'], 'leadership-lab')
        self.assertEqual(selected['webp'], '/images/moyera-london-project-implementation-change-adoption.webp')
        self.assertEqual(selected['jpeg'], '/images/moyera-london-project-implementation-change-adoption.jpg')
        self.assertEqual((selected['width'], selected['height']), (1920, 1280))
        self.assertIsNone(selected['quality'])
        self.assertEqual(before, {path: sha(path) for path in self.sources})

        legacy_source = self.site.input_path(self.legacy['input'])
        self.make_image(legacy_source)
        legacy = self.site.transform(self.legacy)
        self.assertEqual(legacy['webp'], '/images/moyera-london-ai-digital-leadership-lab.webp')
        self.assertNotEqual(legacy['webp'], selected['webp'])

        self.site.ASSETS = [spec, self.legacy]
        self.site.write_outputs([selected, legacy])
        path = self.root / 'lib/site-images.ts'
        data = read_site_data(path)
        self.assertEqual([entry['role'] for entry in data],
                         ['leadership-lab', 'legacy-ai-digital-leadership-lab'])
        self.assertIn('programme-leadership-lab', data[0]['aliases'])
        self.site.check_outputs()
        self.assertEqual(before, {path: sha(path) for path in self.sources})
        data[0]['aliases'] = []
        manifest = path.read_text(encoding='utf-8')
        start, rest = manifest.split('const SITE_IMAGE_DATA = ', 1)
        _, end = rest.split(' as const satisfies', 1)
        path.write_text(start + 'const SITE_IMAGE_DATA = ' + json.dumps(data) + ' as const satisfies' + end,
                        encoding='utf-8')
        with self.assertRaisesRegex(AssertionError, 'metadata differs'):
            self.site.check_outputs()

    def test_responsive_registry_uses_exact_approved_derivative_bytes(self):
        responsive = self.responsive()
        before = {path: sha(path) for path in self.sources}
        delivery, audit = responsive.prepare(self.spec)
        self.assertEqual(delivery['role'], 'leadership-lab')
        self.assertEqual(delivery['alt'], self.spec['alt'])
        self.assertEqual((delivery['width'], delivery['height']), (1920, 1280))
        self.assertEqual([item[:2] for item in delivery['variants']], [[768, 512], [1280, 853], [1920, 1280]])
        self.assertIn(self.spec['input'], delivery['aliases'])
        self.assertIn('programme-leadership-lab', delivery['aliases'])
        self.assertIn('project-implementation-change-adoption', delivery['aliases'])
        self.assertIsNone(audit['quality'])
        for variant, generated in zip(self.spec['approvedVariants'], delivery['variants']):
            width, height, webp_hash, jpg_hash, png_hash = generated
            self.assertIsNone(png_hash)
            for extension, token in (('webp', webp_hash), ('jpg', jpg_hash)):
                source = self.site.input_path(variant[extension])
                output = responsive.DEST / f"{self.spec['basename']}-{width}-{token}.{extension}"
                self.assertIn(variant[extension], delivery['aliases'])
                self.assertEqual(output.read_bytes(), source.read_bytes())
                self.assertEqual(token, sha(source)[:12])
                self.assertEqual(audit['outputs'][output.name]['sha256'], sha(source))
                with Image.open(output) as image:
                    self.assertEqual(image.size, (width, height))
        second_delivery, second_audit = responsive.prepare(self.spec)
        self.assertEqual((delivery, audit), (second_delivery, second_audit))
        self.assertEqual(before, {path: sha(path) for path in self.sources})

    def test_preflight_rejects_missing_or_mislabelled_approved_derivatives(self):
        self.site.ASSETS = [self.spec]
        self.site.validate_spec()
        jpg = self.site.input_path(self.spec['approvedVariants'][0]['jpg'])
        self.make_image(jpg, (768, 512), 'webp')
        with self.assertRaisesRegex(ValueError, 'unexpected image format'):
            self.site.validate_spec()
        jpg.unlink()
        with self.assertRaises(FileNotFoundError):
            self.site.validate_spec()

    def test_preflight_rejects_wrong_full_geometry_and_variant_geometry(self):
        full = self.spec['approvedVariants'][-1]
        for ext in ('webp', 'jpg'):
            self.make_image(self.site.input_path(full[ext]), (1920, 1281), ext)
        with self.assertRaisesRegex(ValueError, '1920×1280'):
            self.site.approved_variants(self.spec)
        for ext in ('webp', 'jpg'):
            self.make_image(self.site.input_path(full[ext]), (1920, 1280), ext)
        small = self.spec['approvedVariants'][0]
        for ext in ('webp', 'jpg'):
            self.make_image(self.site.input_path(small[ext]), (768, 513), ext)
        with self.assertRaisesRegex(ValueError, 'aspect ratio differs'):
            self.site.approved_variants(self.spec)

    def test_full_regeneration_preserves_catalogue_and_public_lookup_keys(self):
        expected_roles = [
            'digital-leadership', 'workflow-pilot', 'leadership-lab',
            'legacy-ai-digital-leadership-lab', 'ai-governance-review', 'services',
            'delivery', 'training-development', 'digital-transformation',
            'ai-strategy-governance', 'about', 'mission', 'vision', 'insights',
            'insights-ai-governance', 'insights-change-adoption', 'founder', 'marble',
            'brushstroke', 'shell', 'fabric', 'advisory-context', 'creative-process',
            'experience-existing', 'experience-moyera', 'experience-landscape',
            'logo', 'logo-lilac', 'logo-white',
            *[f'method-{step}-{tone}' for step in ('listen', 'align', 'build', 'prove', 'sustain')
              for tone in ('purple', 'white')],
        ]
        self.assertEqual([spec['role'] for spec in self.site.ASSETS], expected_roles)
        for spec in self.site.ASSETS:
            source = self.site.input_path(spec['input'])
            if not source.exists():
                self.make_image(source, transparent=spec['kind'] == 'png')
        for source in ('/manus-storage/moyera-london-hero-poster_05ee3f4f.jpg',
                       '/manus-storage/london-advisory-african-team-poster-v4_e82359b0.webp'):
            self.make_image(self.site.input_path(source))
        originals = {self.site.input_path(spec['input']): sha(self.site.input_path(spec['input']))
                     for spec in self.site.ASSETS}
        originals.update({path: sha(path) for path in self.sources})
        with contextlib.redirect_stdout(io.StringIO()), patch.object(sys, 'argv', ['prepare-site-images.py']):
            self.site.main()
            responsive = self.responsive()
            responsive.main()
        site_entries = read_site_data(self.root / 'lib/site-images.ts')
        delivery_entries = read_delivery_data(self.root / 'lib/image-delivery-data.ts')
        self.assertEqual([entry['role'] for entry in site_entries], expected_roles)
        self.assertEqual([entry['role'] for entry in delivery_entries],
                         expected_roles + ['home-hero-poster', 'london-hero-poster'])
        site_by_role = {entry['role']: entry for entry in site_entries}
        delivery_by_role = {entry['role']: entry for entry in delivery_entries}
        for spec in self.site.ASSETS:
            site_entry, delivery = site_by_role[spec['role']], delivery_by_role[spec['role']]
            for key in ('role', 'alt', 'decorative', 'kind', 'banner'):
                self.assertEqual(site_entry[key], spec[key], (spec['role'], key))
                self.assertEqual(delivery[key], spec[key], (spec['role'], key))
            self.assertEqual(site_entry['originalSources'], [spec['input']])
            self.assertEqual(site_entry['aliases'], spec['aliases'])
            self.assertEqual(site_entry['replacementSources'], spec['redirects'])
            self.assertEqual(site_entry['note'], spec['note'])
            public_keys = [spec['role'], spec['input'], *spec['aliases'], *spec['redirects']]
            for key in public_keys:
                if not key.startswith('/home/'):
                    self.assertIn(key, delivery['aliases'], (spec['role'], key))
            self.assertFalse(any(key.startswith('/home/') for key in delivery['aliases']))
        # The exported lookup uses first ownership; the programme key must select
        # the approved whiteboard while the old source and role remain reachable.
        for entries in (site_entries, delivery_entries):
            lookup = {}
            for entry in entries:
                keys = [entry['role'], *entry['aliases']]
                if 'originalSources' in entry:
                    keys += entry['originalSources'] + entry['replacementSources']
                for key in keys:
                    lookup.setdefault(key, entry['role'])
            self.assertEqual(lookup['programme-leadership-lab'], 'leadership-lab')
            self.assertEqual(lookup[self.legacy['input']], 'legacy-ai-digital-leadership-lab')
            self.assertEqual(lookup[self.legacy['aliases'][0]], 'legacy-ai-digital-leadership-lab')
        selected = delivery_by_role['leadership-lab']
        self.assertEqual((selected['width'], selected['height']), (1920, 1280))
        self.assertEqual([variant[:2] for variant in selected['variants']],
                         [[768, 512], [1280, 853], [1920, 1280]])
        self.assertEqual(originals, {path: sha(path) for path in originals})


if __name__ == '__main__':
    unittest.main()
