#!/usr/bin/env python3
"""Compatibility entry point; preserve the owner's complete supplied lockup."""
import runpy
from pathlib import Path

if __name__ == '__main__':
    runpy.run_path(str(Path(__file__).with_name('export-brand.py')), run_name='__main__')
