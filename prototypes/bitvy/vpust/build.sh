#!/bin/sh
cd "$(dirname "$0")" && node -e "
const fs=require('fs'),r=f=>fs.readFileSync('src/'+f,'utf8');
const js=\"(()=>{'use strict';\\n\"+['sim.js','art.js','audio.js','main.js'].map(r).join('\\n')+'\\n})();';
new Function(js);fs.writeFileSync('index.html',r('shell.html').replace('/*SRC*/',()=>js));console.log('ok',(js.length/1024|0)+' kB')"
