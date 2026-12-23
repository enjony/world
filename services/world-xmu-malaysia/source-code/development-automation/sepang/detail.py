"""Stage two. Read the completed study index before building detail."""
from functools import lru_cache
import hashlib
import json
from layout import MODELS
from solids import Model
from shoplots import row
from apartments import apartment, core
from market import mall
from station import station


@lru_cache()
def reference_sheets():
    folder=MODELS/'study'
    manifest=json.loads((folder/'index.json').read_text())
    assert len(manifest)==10
    for sheet in manifest:
        assert len(sheet['views'])==3
        assert hashlib.sha256((folder/sheet["plate"]).read_bytes()).hexdigest()==sheet["sha256"]
    return {s['id']:s for s in manifest}


def detail(spec):
    sheet=reference_sheets()[spec['id']]
    m=Model(spec)
    m.reference=sheet['plate']
    schedule={'arena':row,'jasper':row,'avenue':row,'giverny':row,
              'olive':apartment,'bell':apartment,'tangerine':apartment,
              'core':core,'mall':mall,'erl':station}
    schedule[spec['id']](m,spec)
    return m
