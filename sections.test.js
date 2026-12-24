const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync(require('node:path').join(__dirname,'sections.js'),'utf8')

// Small stand-ins for the few DOM calls the script makes.
class Node{
 constructor(tag,id='',data={}){
  Object.assign(this,{tag,id,dataset:data,children:[],parentElement:null,attributes:{},style:{},hidden:false,open:false,events:{},scrolls:0})
  this.classList={add(){},toggle(){}}
 }
 append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n)}return this}
 prepend(n){n.parentElement=this;this.children.unshift(n)}
 setAttribute(k,v){this.attributes[k]=v}
 contains(n){for(;n;n=n.parentElement)if(n===this)return true;return false}
 closest(tag){for(let n=this;n;n=n.parentElement)if(n.tag===tag)return n;return null}
 walk(){return [this,...this.children.flatMap(n=>n.walk())]}
 scrollIntoView(){this.scrolls++}
 getBoundingClientRect(){return {top:this.tag==='div'&&this.className==='tabBar'?barTop:900}}
 dispatchEvent(){}
 addEventListener(k,f){this.events[k]=f}
 focus(){document.activeElement=this}
}
let document,barTop=900,went=[]
function open({hash='',lang='ko',saved={}}={}){
 const body=new Node('body'),root=new Node('div','',{tabs:'main',ko:'분석',en:'Analysis',ja:'分析'})
 const [one,two,three]=[['one','하나'],['two','둘'],['three','셋']].map(([id,ko])=>new Node('div',id,{ko,en:id,ja:id+'章'}))
 const outer=new Node('details','outer'),inner=new Node('details','inner'),deep=new Node('p','deep')
 inner.append(deep);outer.append(inner);two.append(outer)
 root.append(one,two,three)
 body.append(root)
 document={
  activeElement:null,documentElement:{lang,scrollHeight:2000},body,readyState:'complete',
  createElement:tag=>new Node(tag),
  getElementById:id=>body.walk().find(n=>n.id===id)??null,
  querySelectorAll:q=>q==='[data-tabs]'?[root]:q==='details.fold[id]'?[outer]:[],
  querySelector:()=>null
 }
 const listeners={},location={pathname:'/demo/',search:'',hash}
 const window={}
 vm.runInNewContext(source,{
  window,document,location,Event:class{},URLSearchParams,decodeURIComponent,scrollY:0,innerHeight:800,scrollTo:to=>went.push(to.top),
  sessionStorage:{getItem:k=>saved[k]??null,setItem:(k,v)=>{saved[k]=v}},
  history:{state:null,replaceState:(a,b,url)=>{location.hash=url}},
  addEventListener:(k,f)=>{listeners[k]=f}
 })
 const bar=root.children[0]
 return {bar,tabs:bar.children,panels:[one,two,three],outer,inner,deep,saved,location,listeners,window}
}
const shown=page=>page.panels.map(p=>!p.hidden)

let page=open()
assert.equal(page.bar.attributes.role,'tablist')
assert.deepEqual(page.tabs.map(t=>t.textContent),['하나','둘','셋'])
assert.deepEqual(open({lang:'ja'}).tabs.map(t=>t.textContent),['one章','two章','three章'])
assert.deepEqual(shown(page),[true,false,false])
assert.deepEqual(page.tabs.map(t=>t.tabIndex),[0,-1,-1])

// A choice survives a reload and gives the panel an address.
page.tabs[2].onclick()
assert.deepEqual(shown(page),[false,false,true])
assert.equal(page.location.hash,'#three')

// A fold that was left open opens again, and closing it is remembered too.
const kept={},fold=open({saved:kept}).outer
assert.equal(fold.open,false)
fold.open=true
fold.events.toggle()
assert.equal(open({saved:kept}).outer.open,true)
fold.open=false
fold.events.toggle()
assert.equal(open({saved:kept}).outer.open,false)
assert.deepEqual(shown(open({saved:page.saved})),[false,false,true])

// An address inside a closed fold opens the tab and every fold around the target.
page=open({hash:'#deep',saved:page.saved})
assert.deepEqual(shown(page),[false,true,false])
assert(page.outer.open&&page.inner.open)
assert.equal(page.deep.scrolls,1)
page.location.hash='#one'
page.listeners.hashchange()
assert.deepEqual(shown(page),[true,false,false])
assert.equal(page.bar.scrolls,1)
// A tab bar on the first screen keeps the title above it in view.
barTop=150
page.window.openSection('three')
assert.deepEqual([page.bar.scrolls,went],[1,[0]])
assert.equal(page.window.openSection('missing'),false)
for(const hash of ['#unknown','#%E0%A4%A'])assert.deepEqual(shown(open({hash})),[true,false,false])

// Arrow keys move the focus and the panel together.
page=open()
document.activeElement=page.tabs[0]
for(const [key,i] of [['ArrowRight',1],['End',2],['ArrowRight',0],['ArrowLeft',2],['Home',0]]){
 page.bar.onkeydown({key,preventDefault(){}})
 assert.equal(document.activeElement,page.tabs[i])
 assert.equal(page.tabs[i].attributes['aria-selected'],'true')
 assert.equal(shown(page).indexOf(true),i)
}
