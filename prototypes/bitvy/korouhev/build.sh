#!/bin/sh
# Joins src/ into the single playable file.
cd "$(dirname "$0")/src" && node -e "
const f=require('fs'),r=n=>f.readFileSync(n,'utf8');const js='(()=>{\'use strict\';\n'+r('sim.js').replace(/if \(typeof module.*\n/,'')+r('sprites.js')+r('view.js')+'\n})();';
f.writeFileSync('../index.html',r('page.html').replace('/*JS*/',()=>js));"
