import { createRequire } from 'node:module'
import { resolve,join } from 'node:path'
import { mkdir,readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
const prefix=process.argv[2]
if(!prefix)throw Error('Pass the isolated Playwright installation directory.')
const {chromium}=createRequire(join(resolve(prefix),'package.json'))('playwright')
const output=resolve('browser-results')
await mkdir(output,{recursive:true})
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  const file=path==='/'?'index.html':path==='/app.js'?'app.js':null
  if(!file){res.writeHead(404);res.end();return}
  try{const data=await readFile(join('demo',file));res.writeHead(200,{'content-type':file.endsWith('.js')?'text/javascript':'text/html'});res.end(data)}
  catch{res.writeHead(500);res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port
let browser
const errors=[]
async function visible(locator){await locator.waitFor({state:'visible',timeout:20000})}
async function enabled(locator){await locator.waitFor({state:'visible',timeout:20000});await locator.page().waitForFunction(el=>!el.disabled,await locator.elementHandle(),{timeout:20000})}
async function checkSource(page,pattern){const area=page.getByRole('textbox',{name:'Mermaid source',exact:true});await visible(area);assert.match(await area.inputValue(),pattern)}
async function ready(page){await enabled(page.getByRole('button',{name:'Add Process',exact:true}))}
async function download(page,name,verify){
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name,exact:true}).click()])
  const path=await file.path();assert.ok(path)
  await verify(await readFile(path),file.suggestedFilename())
}
try{
  browser=await chromium.launch({headless:true})
  for(const [name,viewport] of [['desktop',{width:1280,height:900}],['narrow',{width:390,height:844}]]){
    const context=await browser.newContext({viewport,acceptDownloads:true,hasTouch:name==='narrow',isMobile:name==='narrow'})
    const page=await context.newPage()
    page.on('pageerror',error=>errors.push(name+': '+error.message))
    try{
      await page.goto(url);await ready(page)
      await page.screenshot({path:join(output,name+'-initial.png')})
      const palette=page.getByRole('button',{name:'Add Process',exact:true})
      await palette.click();await ready(page)
      await page.getByRole('button',{name:'Source',exact:true}).click()
      await checkSource(page,/N1\["Process"\]/)
      await page.getByRole('button',{name:'Undo',exact:true}).click()
      const area=page.getByRole('textbox',{name:'Mermaid source',exact:true})
      assert.doesNotMatch(await area.inputValue(),/N1/)
      await page.getByRole('button',{name:'Redo',exact:true}).click()
      await checkSource(page,/N1/)
      const draft=await area.inputValue()
      await area.fill('flowchart TD\n A[broken')
      await visible(page.getByText('Mermaid validation:',{exact:false}))
      assert.equal(await area.inputValue(),'flowchart TD\n A[broken')
      await download(page,'MMD ↓',async(data)=>assert.equal(data.toString(),'flowchart TD\n A[broken'))
      await area.fill('sequenceDiagram\n Alice->>Bob: Hello')
      await page.getByRole('button',{name:'Visual',exact:true}).click()
      await visible(page.getByRole('button',{name:'Open Source',exact:true}))
      await page.getByRole('button',{name:'Open Source',exact:true}).click()
      await checkSource(page,/Alice->>Bob/)
      await area.fill(draft)
      await page.getByRole('button',{name:'Visual',exact:true}).click()
      await ready(page)
      const search=page.getByPlaceholder('ID or label')
      await search.fill('N1');await page.getByRole('button',{name:'N1 · Process',exact:true}).click()
      await visible(page.getByText('ID: N1',{exact:true}))
      await page.getByRole('button',{name:'Preview',exact:true}).click()
      await visible(page.getByRole('img',{name:'Mermaid diagram preview'}))
      await download(page,'SVG ↓',async(data)=>assert.match(data.toString(),/<svg\b/))
      await download(page,'PNG ↓',async(data)=>assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a'))
      await download(page,'MD ↓',async(data)=>assert.match(data.toString(),/mermaid\nflowchart/))
      await page.getByRole('button',{name:'Visual',exact:true}).click();await ready(page)
      const separator=page.getByRole('separator',{name:'Elements panel width'})
      if(name==='desktop'){
        await visible(separator);await separator.focus();await separator.press('ArrowRight')
        assert.equal(await separator.getAttribute('aria-valuenow'),'146')
      }else assert.equal(await separator.isVisible(),false)
      await page.screenshot({path:join(output,name+'-edited.png')})
      console.log('PASS browser '+name+': insert, source undo/redo, invalid draft, unsupported fallback, search, SVG/PNG/Markdown export, responsive panel')
    }catch(error){await page.screenshot({path:join(output,name+'-failure.png')}).catch(()=>{});throw error}
    finally{await context.close()}
  }
  assert.deepEqual(errors,[],'Unexpected uncaught browser errors')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
