#!/bin/sh
# joins src/*.js into one index.html
cd "$(dirname "$0")" && python3 -c "
import glob
js=''.join(open(f).read() for f in sorted(glob.glob('src/[0-9]*.js')))
open('index.html','w').write(open('src/shell.html').read().replace('/*JS*/',js))"
