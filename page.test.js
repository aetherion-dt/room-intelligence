'use strict'
// Static checks on the pages: every control a script looks up exists, every Korean text has its English and Japanese
// counterpart, and nothing on a page needs an inline script or style, which its content policy would block.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const hangul=/[가-힣]/
for(const file of ['index.html','visitor.html','campus/visitor.html','campus/campus.html','campus/twin/index.html']){
 const html=read(file),sources=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>read(path.join(path.dirname(file),m[1]).split('?')[0]))
 const code=sources.join('\n')
 const ids=new Set([...(html+code).matchAll(/\bid="([\w-]+)"/g),...code.matchAll(/\bid:'([\w-]+)'/g),...code.matchAll(/\.id='([\w-]+)'/g),...code.matchAll(/\bfield\('([\w-]+)'/g)].map(m=>m[1]))
 for(const id of [...ids])ids.add(id+'Tab')
 const begins=[...code.matchAll(/\bid="([\w-]+)\$\{/g)].map(m=>m[1])
 const missing=[...new Set([...code.matchAll(/\b(?:el|byId)\('([\w-]+)'\)(?!\n if\()/g)].map(m=>m[1]))].filter(id=>!ids.has(id)&&!begins.some(b=>id.startsWith(b)))
 assert.deepEqual(missing,[],file+' lacks controls its scripts look up')
 const untranslated=[]
 // The site also translates the older hour-by-hour tables inside two folds of the 3D page.
 const own=html.replace(/(<details class="fold" id="(?:dayFold|stepFold)">.*?<\/summary>)[\s\S]*?(?=<details class="fold"|<\/div>\n<div id="week")/g,'$1')
 for(const [,tag,attributes,text] of own.matchAll(/<(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>([^<]*)/g)){
  assert.equal(/\bdata-en=/.test(attributes),/\bdata-ja=/.test(attributes),`${file} translates only one language: ${text||attributes}`)
  if(hangul.test(text)&&tag!=='title'&&!/\bdata-en=/.test(attributes))untranslated.push(text.trim())
 }
 // The site that hosts the 600-room search translates it.
 if(file!=='campus/campus.html')assert.deepEqual(untranslated,[],file+' has text without English and Japanese')
 assert.match(html,/img-src 'self'/,file+' blocks the icon of the site that hosts it')
 assert.doesNotMatch(html,/<[^>]+\sstyle="/,file+' uses an inline style')
 assert.doesNotMatch(html,/<script(?![^>]*\bsrc=)[^>]*>/,file+' uses an inline script')
}
// A link can open any tab of the 3D page, so each tab brings its own question and first step.
const tabs=[...read('campus/twin/index.html').matchAll(/^<div id="(\w+)" data-ko=/gm)].map(m=>m[1])
assert.ok(tabs.length>1)
for(const tab of tabs)assert.match(read('campus/twin/app.js'),new RegExp(`\\n ${tab}:\\[\\[.+?\\],\\[.+?\\]\\]`),`the ${tab} tab has no question`)
// What the roles tell each other lives in the day that this tab saves, not in the page.
const roles=read('campus/visitor-roles.js')
for(const field of ['requested','checked','seen','told','visit','step']){
 assert.match(read('visitor-state.js'),new RegExp(`\\b${field}:`),'a new day lacks '+field)
 assert.doesNotMatch(roles,new RegExp(`(?:let|,)\\s*${field}\\s*=\\s*(?:new|\\[|null)`),field+' would be lost on a reload')
}
assert.match(read('visitor-ui.js'),/state=\{\.\.\.newDay\(\),\.\.\.saved\.state\}/)
// The clock bar keeps the bottom edge on short tabs, and the 600-room floor name keeps its row on a phone.
assert.match(read('visitor.css'),/body:has\(#controls\)\{display:flex;flex-direction:column;min-height:100dvh\}/)
assert.match(read('campus/campus.css'),/@media\(max-width:999px\)\{[^@]*#board \.line #quick\{flex:1 1 100%/)
assert.match(read('visitor.css'),/body:has\(#controls\)>:not\(#controls\) :is\([^)]*\[tabindex\]\)\{scroll-margin-bottom:/)
// Without a free room the 600-room search offers the nearest start that has one, later first.
{
 const source=read('campus/campus.js'),part=source.slice(source.indexOf(' // Offer the next start'),source.indexOf(" $('more').hidden"))
 for(const [open,shown] of [[[600,900],'600'],[[540],'540'],[[],undefined]]){
  const added=[],note={append:x=>added.push(x)},options=Array.from({length:36},(_,i)=>({value:String(540+i*15)}))
  require('node:vm').runInNewContext(part,{only:true,conflict:undefined,list:[1],q:{start:570,duration:90},clock:String,$:id=>id==='results'?{querySelector:()=>note}:{options},
   campus:{search:q=>[{error:open.includes(q.start)?'':'예약 중복'}]},document:{createElement:()=>({})}})
  assert.equal(added[0]?.textContent.split('부터')[0],shown)
 }
}
// One wide control must not push the cards of the 3D page past the right margin.
assert.match(read('campus/twin/style.css'),/\.desk\{display:grid;grid-template-columns:minmax\(0,1fr\);/)
console.log('pages OK')
