#!/usr/bin/env python3
"""Localized edits to four immutable, raster-backed MOYERA brochures.

Dependencies: pymupdf, fonttools, pillow, numpy.
Run: python3 scripts/update-programme-brochures.py

Original visible pages are JPEG artwork plus invisible Glyphless OCR. The
original display font is not embedded. Replacement display lettering uses
DM Serif Display, the best compatible face identified; original lettering,
logos, pictures, watermarks and all unapproved page regions are untouched.
New visible lettering is drawn as vector outlines, while the original OCR
stream is edited in place, preventing duplicate extractable text.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

import numpy as np
import pymupdf as fitz
from PIL import Image
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
FONT_DIR = Path(__file__).resolve().parent / 'brochure-fonts'
MAPPINGS = [
    (6, 'AI & Technology', 'AI Governance & Readiness Review', 'ai-governance-readiness-review.pdf', ['AI Governance &', 'Readiness Review'], 48),
    (5, 'Transformation & Implementation', 'Digital Workflow Pilot', 'digital-workflow-pilot.pdf', ['Digital Workflow', 'Pilot'], 44),
    (4, 'Training & Capability Development', 'Digital Project, Product & AI Leadership', 'digital-project-product-ai-leadership.pdf', ['Digital Project, Product', '& AI Leadership'], 42),
    (7, 'Strategy & Advisory', 'AI & Digital Leadership Lab', 'ai-digital-leadership-lab.pdf', ['AI & Digital', 'Leadership Lab'], 48),
]


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


class Typeface:
    def __init__(self, path):
        self.font = TTFont(path)
        self.glyphs = self.font.getGlyphSet()
        self.cmap = self.font.getBestCmap()
        self.upm = self.font['head'].unitsPerEm
        self.metrics = self.font['hmtx'].metrics

    def glyph_name(self, char):
        return self.cmap[ord(char)]

    def width(self, text, size):
        return sum(self.metrics[self.glyph_name(c)][0] for c in text) * size / self.upm

    def bounds(self, text, size):
        x = 0
        bounds = None
        for c in text:
            name = self.glyph_name(c)
            pen = BoundsPen(self.glyphs)
            self.glyphs[name].draw(pen)
            if pen.bounds:
                a,b,cc,d = pen.bounds
                candidate = (a+x,b,cc+x,d)
                if bounds is None:
                    bounds = candidate
                else:
                    bounds = (min(bounds[0],candidate[0]),min(bounds[1],candidate[1]),max(bounds[2],candidate[2]),max(bounds[3],candidate[3]))
            x += self.metrics[name][0]
        return tuple(v * size / self.upm for v in bounds)

    def draw(self, page, text, x, baseline, size, color):
        shape = page.new_shape()
        scale = size / self.upm
        for c in text:
            name = self.glyph_name(c)
            pen = OutlinePen(self.glyphs, shape, x, baseline, scale)
            self.glyphs[name].draw(pen)
            x += self.metrics[name][0] * scale
        shape.finish(color=None, fill=color, closePath=False, even_odd=False)
        shape.commit(overlay=True)


class OutlinePen(BasePen):
    def __init__(self, glyphset, shape, x, baseline, scale):
        super().__init__(glyphset)
        self.shape, self.x, self.baseline, self.scale = shape,x,baseline,scale
        self.current = None
        self.start = None

    def point(self, p):
        return fitz.Point(self.x+p[0]*self.scale, self.baseline-p[1]*self.scale)

    def _moveTo(self, p):
        self.current = self.start = self.point(p)

    def _lineTo(self, p):
        q = self.point(p)
        self.shape.draw_line(self.current, q)
        self.current = q

    def _curveToOne(self, p1, p2, p3):
        a,b,c = self.point(p1),self.point(p2),self.point(p3)
        self.shape.draw_bezier(self.current,a,b,c)
        self.current = c

    def _qCurveToOne(self, p1, p2):
        q,end = self.point(p1),self.point(p2)
        c1 = self.current + (q-self.current)*(2/3)
        c2 = end + (q-end)*(2/3)
        self.shape.draw_bezier(self.current,c1,c2,end)
        self.current = end

    def _closePath(self):
        if self.current != self.start:
            self.shape.draw_line(self.current,self.start)
        self.current = self.start

    def _endPath(self):
        pass


def hextext(text):
    return text.encode('utf-16-be').hex()


def raster(page):
    xref = page.get_images(full=True)[0][0]
    p = fitz.Pixmap(page.parent, xref)
    return Image.frombytes('RGB',(p.width,p.height),p.samples)


def sample_color(page, point):
    im = raster(page)
    a = np.array(im)
    x,y = round(point[0]*4),round(point[1]*4)
    patch = a[y-3:y+4,x-3:x+4].reshape(-1,3)
    return tuple(v/255 for v in Counter(map(tuple,patch)).most_common(1)[0][0])


def mask(page, rect, color):
    page.draw_rect(fitz.Rect(rect), color=None, fill=color, overlay=True)


def cover_target(page):
    spans = [s for b in page.get_text('dict')['blocks'] if b['type']==0 for l in b['lines'] for s in l['spans'] if s['size']>30 and s['bbox'][1]<350]
    rect = fitz.Rect(spans[0]['bbox'])
    for span in spans[1:]:
        rect |= fitz.Rect(span['bbox'])
    return rect


def edit_cover_ocr(stream, lines, x, baselines, fontsize, height):
    replacement = '/H1 << /MCID 1 >> BDC\n'
    for line,y in zip(lines,baselines):
        replacement += f'/F0 {fontsize:g} Tf\n100 Tz\n1 0 0 1 {x:g} {height-y:g} Tm\n<{hextext(line)}> Tj\n'
    replacement += 'EMC'
    result,n = re.subn(r'/H1\s*<<.*?>>\s*BDC.*?EMC',replacement,stream,count=1,flags=re.S)
    if n!=1:
        raise AssertionError('Expected exactly one original cover H1 OCR block')
    return result


def replace_diagnostic_ocr(stream):
    """Handle both a single string and the original two-line CTA strings."""
    changed = 0
    previous_diagnostic = False
    def repl(match):
        nonlocal changed,previous_diagnostic
        token = match.group(1)
        if len(token)%4:
            return match.group(0)
        try:
            text = bytes.fromhex(token).decode('utf-16-be')
        except (ValueError,UnicodeError):
            return match.group(0)
        new,n = re.subn(r'diagnostic\s+conversation','discovery session',text,flags=re.I)
        if n:
            changed += n
        elif re.search(r'diagnostic\s*$',text,re.I):
            new = re.sub(r'diagnostic(?=\s*$)','discovery',text,flags=re.I)
            previous_diagnostic = True
            changed += 1
        elif previous_diagnostic and re.fullmatch(r'\s*conversation\s*',text,re.I):
            new = re.sub(r'conversation','session',text,flags=re.I)
            previous_diagnostic = False
        else:
            new = text
        return '<'+hextext(new)+'>'
    return re.sub(r'<([0-9A-Fa-f]+)>',repl,stream),changed


def normalized(text):
    return ' '.join(text.split())


def edited_text_by_original_blocks(page, cover_lines=None):
    parts=[]
    cover_done=False
    for b in page.get_text('dict')['blocks']:
        if b['type']!=0:
            continue
        for l in b['lines']:
            text=''.join(s['text'] for s in l['spans'])
            is_cover_title = page.number==0 and any(s['size']>30 and s['bbox'][1]<350 for s in l['spans'])
            if is_cover_title:
                if not cover_done:
                    parts.append(' '.join(cover_lines))
                    cover_done=True
            else:
                parts.append(text)
    return re.sub(r'diagnostic\s+conversation','discovery session',normalized(' '.join(parts)),flags=re.I)


def render_verify(source,output,check_dir,source_hash,regions,cover_lines,title,expected_changes):
    with fitz.open(source) as original, fitz.open(output) as edited:
        assert len(original)==len(edited)==6
        assert edited.metadata['title']==title
        text_checks=[]
        pixel_checks=[]
        for i,(a,b) in enumerate(zip(original,edited)):
            expected=edited_text_by_original_blocks(a,cover_lines)
            actual=normalized(b.get_text())
            assert actual==expected, f'Unexpected extracted-text change on page {i+1}:\nEXPECTED: {expected}\nACTUAL: {actual}'
            assert not re.search(r'diagnostic\s+conversation',actual,re.I)
            assert a.rect==b.rect
            text_checks.append({'page':i+1,'only_approved_text_changes':True})
            pa,pb=a.get_pixmap(matrix=fitz.Matrix(4,4),alpha=False),b.get_pixmap(matrix=fitz.Matrix(4,4),alpha=False)
            aa=np.frombuffer(pa.samples,dtype=np.uint8).reshape(pa.height,pa.width,pa.n)
            bb=np.frombuffer(pb.samples,dtype=np.uint8).reshape(pb.height,pb.width,pb.n)
            difference=np.any(aa!=bb,axis=2)
            allowed=np.zeros(difference.shape,dtype=bool)
            for r in regions.get(i,[]):
                rr=fitz.Rect(r)
                # Include renderer antialiasing at rectangle boundaries only.
                x0=max(0,int(rr.x0*4)-2);y0=max(0,int(rr.y0*4)-2)
                x1=min(pa.width,int(rr.x1*4)+3);y1=min(pa.height,int(rr.y1*4)+3)
                allowed[y0:y1,x0:x1]=True
            outside=int(np.count_nonzero(difference & ~allowed))
            assert outside==0, f'Unapproved pixel changes on page {i+1}: {outside}'
            assert original.xref_stream(a.get_images()[0][0])==edited.xref_stream(b.get_images()[0][0]), 'Original page JPEG was changed'
            pixel_checks.append({'page':i+1,'changed_pixels_outside_approved_regions':outside,'original_page_image_stream_identical':True})
            if i in (0,5):
                suffix='cover' if i==0 else 'last-page'
                pb.save(check_dir/(output.stem+'-'+suffix+'.png'))
        assert normalized(' '.join(cover_lines)) in normalized(edited[0].get_text())
        assert sha256(source)==source_hash, 'Source file modified'
        return {'output':str(output),'bytes':output.stat().st_size,'sha256':sha256(output),'title':title,'pages':6,'diagnostic_phrase_replacements':expected_changes,'source_sha256':source_hash,'source_unchanged':True,'text_checks':text_checks,'pixel_checks':pixel_checks,'replacement_typography_caveat':'Original visible display text is rasterized, with only a Glyphless OCR font embedded. Localized replacement display text uses compatible DM Serif Display; footer replacement uses the existing Source Sans 3 Semibold face. No other typography or imagery is changed.'}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir',type=Path,default=Path('/home/ubuntu/upload'))
    parser.add_argument('--output-dir',type=Path,default=ROOT/'public/brochures')
    parser.add_argument('--check-dir',type=Path,default=Path('/tmp/moyera-brochure-checks'))
    args=parser.parse_args()
    args.output_dir.mkdir(parents=True,exist_ok=True)
    args.check_dir.mkdir(parents=True,exist_ok=True)
    display=Typeface(FONT_DIR/'DMSerifDisplay-Regular.ttf')
    sans=Typeface(FONT_DIR/'SourceSans3-Semibold.ttf')
    reports=[]
    for number,old_title,title,filename,lines,preferred_size in MAPPINGS:
        source=args.source_dir/f'MOYERALondon–ServiceBrochures({number}).pdf'
        output=args.output_dir/filename
        source_hash=sha256(source)
        regions={}
        with fitz.open(source) as doc:
            page=doc[0]
            target=cover_target(page)
            subtitles=[s['bbox'][1] for b in page.get_text('dict')['blocks'] if b['type']==0 for l in b['lines'] for s in l['spans'] if 16<s['size']<30 and 290<s['bbox'][1]<420]
            # OCR boxes omit some actual raster descenders; stop before the subtitle.
            rect=fitz.Rect(70,target.y0-3,max(480,target.x1+3),min(subtitles)-3)
            # Keep all cover labels, subtitles and decorative line art outside this region.
            size=min(preferred_size,408/max(display.width(l,1) for l in lines))
            top=max(200,target.y0)
            lineheight=size*1.10
            ink_top=max(display.bounds(lines[0],size)[3],0)
            baseline=top+ink_top
            baselines=[baseline+j*lineheight for j in range(len(lines))]
            while baselines[-1]-display.bounds(lines[-1],size)[1]>rect.y1-2:
                size-=0.25
                lineheight=size*1.10
                baseline=top+display.bounds(lines[0],size)[3]
                baselines=[baseline+j*lineheight for j in range(len(lines))]
            bg=sample_color(page,(470,210))
            fg=sample_color(page,(100,235))
            # Original cream foreground, sampled from the dominant bright glyph pixels.
            image=np.array(raster(page)); crop=image[int(target.y0*4):int(target.y1*4),int(target.x0*4):int(target.x1*4)]
            bright=crop[crop[:,:,0]>220]
            fg=tuple(v/255 for v in Counter(map(tuple,bright)).most_common(1)[0][0])
            streamxref=page.get_contents()[0]
            stream=doc.xref_stream(streamxref).decode('latin1')
            stream=edit_cover_ocr(stream,lines,72,baselines,size,page.rect.height)
            doc.update_stream(streamxref,stream.encode('latin1'))
            mask(page,rect,bg)
            for line,y in zip(lines,baselines):
                display.draw(page,line,72,y,size,fg)
            regions[0]=[list(rect)]
            changes=0
            for page_index in range(1,6):
                p=doc[page_index]
                xref=p.get_contents()[0]
                original_stream=doc.xref_stream(xref).decode('latin1')
                new_stream,n=replace_diagnostic_ocr(original_stream)
                if not n:
                    continue
                changes+=n
                doc.update_stream(xref,new_stream.encode('latin1'))
                bg=sample_color(p,(400,220) if page_index==5 else (750,525))
                if page_index==4:
                    # Book a / middle dot / contact stay as original raster pixels.
                    rect=fitz.Rect(495.5,516.5,626.5,533)
                    mask(p,rect,bg)
                    sans.draw(p,'discovery session',496,528.07,12.75,(1,1,1))
                    regions[page_index]=[list(rect)]
                elif page_index==5:
                    # Original 'Book a' raster lettering is not covered or recreated.
                    r1=fitz.Rect(162.5,216,331,256)
                    r2=fitz.Rect(47,252,257,294)
                    mask(p,r1,bg);mask(p,r2,bg)
                    display.draw(p,'discovery',165.25,245.25,34.5,fg)
                    display.draw(p,'session',48,282.51,34.5,fg)
                    regions[page_index]=[list(r1),list(r2)]
                else:
                    raise AssertionError('Unexpected diagnostic phrase location; refuse broad edit')
            metadata=dict(doc.metadata)
            metadata['title']=title
            doc.set_metadata(metadata)
            doc.save(output,garbage=0,deflate=False)
        report=render_verify(source,output,args.check_dir,source_hash,regions,lines,title,changes)
        reports.append(report)
        print(f'PASS {output} ({report["bytes"]:,} bytes): six pages; exact approved text changes; no outside-region pixel changes',flush=True)
    report_path=args.check_dir/'verification.json'
    report_path.write_text(json.dumps({'brochures':reports,'display_font':'DM Serif Display (compatible replacement; raster original face unavailable)','footer_font':'Source Sans 3 Semibold (existing project asset)'},indent=2)+'\n')
    print(f'Verification report: {report_path}',flush=True)


if __name__=='__main__':
    main()
