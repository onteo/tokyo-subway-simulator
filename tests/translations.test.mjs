import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {parseAst} from 'vite'
import {turkish} from '../src/turkish.ts'

// Words that are the same in Turkish, or names.
const same=new Set(['ja','Normal','Ogikubo – Ikebukuro'])

function texts(node){
  if(node?.type==='Literal')return typeof node.value==='string'?[node.value]:[]
  if(node?.type==='ConditionalExpression')return [...texts(node.consequent),...texts(node.alternate)]
  if(node?.type==='TemplateLiteral')return ['`'+node.quasis.map(q=>q.value.cooked).join('${}')+'`']
  // Joined text needs its own word order, except names covered by a pattern.
  if(node?.type==='BinaryExpression'){
    const last=node.right.value
    return last===' Series'||last===' Station'?[]:['`'+[...texts(node.left),...texts(node.right)].join('…')+'`']
  }
  return []
}
function walk(node,visit){
  if(!node||typeof node!=='object')return
  if(Array.isArray(node))return node.forEach(n=>walk(n,visit))
  if(node.type)visit(node)
  for(const [key,value] of Object.entries(node))if(key!=='loc'&&value&&typeof value==='object')walk(value,visit)
}

test('every text on screen has a Turkish version',()=>{
  const root=new URL('../src/',import.meta.url),missing=[]
  for(const file of readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.ts')&&!f.endsWith('.data.ts'))){
    const code=stripTypeScriptTypes(readFileSync(new URL(file,root),'utf8'),{mode:'transform'})
    walk(parseAst(code),node=>{
      if(node.type!=='CallExpression'||node.callee.type!=='Identifier')return
      const {name}=node.callee,args=node.arguments
      const at=name==='tr'?1:name==='local'?0:-1
      if(at<0||args.length!==at+1)return
      for(const text of texts(args[at])){
        if(!/[a-z]{2}/i.test(text.replaceAll(/<[^>]*>|&\w+;/g,''))||same.has(text))continue
        if(text.startsWith('`')||turkish(text)===text)missing.push(file+': '+text)
      }
    })
  }
  assert.deepEqual([...new Set(missing)],[])
})
