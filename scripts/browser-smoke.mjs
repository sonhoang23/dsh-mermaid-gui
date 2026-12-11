import { createRequire } from 'node:module'
import { resolve,join } from 'node:path'
import { mkdir,readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
const prefix=process.argv[2]
if(!prefix)throw Error('Pass the isolated Playwright installation directory.')
const {chromium}=createRequire(join(resolve(prefix),'package.json'))('playwright')
const output=resolve('browser-results')
await mkdir(output,{recursive:true})
const fixtureDir=await mkdtemp(join(tmpdir(),'mermaid-workspace-'))
await build({entryPoints:['tests/browser/workspace-fixture.tsx'],outfile:join(fixtureDir,'workspace.js'),bundle:true,platform:'browser',target:'es2022',jsx:'automatic',loader:{'.css':'text'},define:{'process.env.NODE_ENV':'"production"'},minify:true,format:'esm'})
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  if(path==='/workspace'){
    const html=(await readFile(join('demo','index.html'),'utf8')).replace('./app.js','/workspace.js')
    res.writeHead(200,{'content-type':'text/html'});res.end(html);return
  }
  if(path==='/workspace.js'){res.writeHead(200,{'content-type':'text/javascript'});res.end(await readFile(join(fixtureDir,'workspace.js')));return}
  const file=path==='/'?'index.html':path==='/app.js'?'app.js':null
  if(!file){res.writeHead(404);res.end();return}
  try{const data=await readFile(join('demo',file));res.writeHead(200,{'content-type':file.endsWith('.js')?'text/javascript':'text/html'});res.end(data)}
  catch{res.writeHead(500);res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port
let browser
const errors=[]
const profile=[]
async function visible(locator){await locator.waitFor({state:'visible',timeout:20000})}
async function imageReady(locator){await visible(locator);await locator.evaluate(async img=>{await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('Preview has no decoded dimensions.')})}
async function enabled(locator){await locator.waitFor({state:'visible',timeout:20000});await locator.page().waitForFunction(el=>!el.disabled,await locator.elementHandle(),{timeout:20000})}
async function checkSource(page,pattern){const area=page.getByRole('textbox',{name:'Mermaid source',exact:true});await visible(area);assert.match(await area.inputValue(),pattern)}
async function compact(page){return await page.locator('.dsh-mermaid-studio').getAttribute('data-compact')==='true'}
async function openActions(page){const more=page.getByRole('button',{name:'Studio actions',exact:true});if(await more.isVisible()&&await more.getAttribute('aria-expanded')!=='true')await more.click()}
async function closeActions(page){const more=page.getByRole('button',{name:'Studio actions',exact:true});if(await more.isVisible()&&await more.getAttribute('aria-expanded')==='true')await more.click()}
async function action(page,name){await openActions(page);await page.getByRole('button',{name,exact:true}).click()}
async function ready(page){const add=page.getByRole('button',{name:'Add Process',exact:true});if(await compact(page)&&!await add.isVisible())await page.getByRole('button',{name:'Elements',exact:true}).click();await enabled(add)}
async function download(page,name,verify){
  await openActions(page)
  if(await compact(page)&&['MMD ↓','SVG ↓','PNG ↓','MD ↓'].includes(name)){const toggle=page.getByRole('button',{name:'Export',exact:true});if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click()}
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
      const started=performance.now();await page.goto(url);
      if(name==='narrow'){
        await visible(page.getByRole('button',{name:'Studio actions',exact:true}))
        const root=page.locator('.dsh-mermaid-studio'),canvas=page.locator('.mg-canvas')
        await visible(canvas)
        const [r,c]=await Promise.all([root.boundingBox(),canvas.boundingBox()])
        assert.ok(c.height/r.height>=0.68,'Mobile canvas occupies '+Math.round(c.height/r.height*100)+'% of Studio')
        assert.ok(c.width>=r.width-8,'Mobile canvas must occupy full pane width')
        assert.equal(await page.getByRole('complementary',{name:'Shape palette'}).isVisible(),false)
        assert.equal(await page.getByRole('complementary',{name:'Inspector'}).isVisible(),false)
        console.log('MOBILE GEOMETRY',JSON.stringify({studio:r,canvas:c,ratio:c.height/r.height}))
        await page.screenshot({path:join(output,'mobile-canvas-first.png')})
        await page.getByRole('button',{name:'Elements',exact:true}).tap()
        await visible(page.getByRole('complementary',{name:'Shape palette'}))
        const opened=await canvas.boundingBox();assert.equal(opened.height,c.height)
        await page.getByRole('button',{name:'Close elements',exact:true}).tap()
        await page.getByRole('button',{name:'Split',exact:true}).tap()
        await page.getByRole('button',{name:'Code',exact:true}).tap()
        await visible(page.getByRole('textbox',{name:'Mermaid source',exact:true}))
        await page.getByRole('button',{name:'Diagram',exact:true}).tap()
        await visible(canvas)
        await page.getByRole('button',{name:'Visual',exact:true}).tap()
      }
      await ready(page);profile.push({viewport:name,initialEditorReadyMs:Math.round(performance.now()-started)})
      await page.screenshot({path:join(output,name+'-initial.png')})
      await openActions(page)
      await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('vi')
      await visible(page.getByRole('button',{name:'Mã nguồn',exact:true}))
      await page.getByRole('combobox',{name:'Giao diện',exact:true}).selectOption('dark')
      assert.equal(await page.locator('.dsh-mermaid-studio').getAttribute('data-mg-theme'),'dark')
      await page.getByRole('combobox',{name:'Ngôn ngữ',exact:true}).selectOption('en')
      await page.getByRole('combobox',{name:'Theme',exact:true}).selectOption('light')
      await page.screenshot({path:join(output,name+'-light.png')})
      await page.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark')
      await page.screenshot({path:join(output,name+'-dark.png')})
      await page.getByRole('combobox',{name:'Theme',exact:true}).selectOption('host')
      await closeActions(page)
      await action(page,'Commands')
      const commands=page.getByRole('region',{name:'Command palette'})
      await commands.getByRole('textbox',{name:'Search commands'}).fill('inspect')
      await commands.getByRole('button',{name:'Inspect diagram',exact:true}).click()
      const inspection=page.getByRole('region',{name:'Diagram inspection'})
      await visible(inspection.getByText('nodes: 3',{exact:true}))
      await page.getByRole('button',{name:'Source',exact:true}).click()
      await checkSource(page,/A\[Start\] --> B\{Valid\?\}/)
      await inspection.getByRole('button',{name:'Close inspection',exact:true}).click()
      const original=await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue()
      await action(page,'Review change')
      const review=page.getByRole('region',{name:'Review proposed change'})
      const proposal=review.getByRole('textbox',{name:'Proposed Mermaid source'})
      await proposal.fill(original.replace('Start','Proposed'))
      await review.getByRole('button',{name:'Validate proposal',exact:true}).click()
      await imageReady(review.getByRole('img',{name:'Proposed diagram preview'}))
      assert.equal(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),original)
      await review.getByRole('button',{name:'Cancel review',exact:true}).click()
      await action(page,'Review change')
      await proposal.fill(original.replace('Start','Proposed'))
      await review.getByRole('button',{name:'Validate proposal',exact:true}).click()
      await enabled(review.getByRole('button',{name:'Apply reviewed source',exact:true}))
      await review.getByRole('button',{name:'Apply reviewed source',exact:true}).click()
      await checkSource(page,/Proposed/)
      await page.getByRole('button',{name:'Undo',exact:true}).click()
      assert.equal(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),original)
      if(name==='desktop'){
        await action(page,'Review change')
        await review.getByRole('button',{name:'Convert to mindmap',exact:true}).click()
        // Default flowchart contains a decision node, so conversion must refuse it.
        await visible(review.getByRole('alert'))
        await review.getByRole('button',{name:'Cancel review',exact:true}).click()
        const area=page.getByRole('textbox',{name:'Mermaid source',exact:true})
        await area.fill('flowchart TD\n A[Root] --> B[Child]\n')
        await action(page,'Review change')
        await review.getByRole('button',{name:'Convert to mindmap',exact:true}).click()
        await visible(review.getByText('Conversion loss report',{exact:true}))
        await review.getByRole('button',{name:'Validate proposal',exact:true}).click()
        await enabled(review.getByRole('button',{name:'Apply reviewed source',exact:true}))
        await review.getByRole('button',{name:'Apply reviewed source',exact:true}).click()
        await checkSource(page,/^mindmap/)
        await page.getByRole('button',{name:'Undo',exact:true}).click()
        await checkSource(page,/^flowchart/)
        await area.fill(original)
      }
      await page.getByRole('button',{name:'Visual',exact:true}).click()
      await ready(page)
      if(name==='desktop'){
        const canvas=page.getByRole('region',{name:'Quick selection actions'})
        const quick=page.getByRole('group',{name:'Quick selection actions',exact:true})
        await page.getByRole('button',{name:'Quick add node',exact:true}).click()
        await enabled(quick.getByRole('button',{name:'+ Next',exact:true}))
        await quick.getByRole('button',{name:'+ Next',exact:true}).click()
        await page.getByRole('button',{name:'Source',exact:true}).click()
        await checkSource(page,/N1 --> N2/)
        await page.getByRole('button',{name:'Undo',exact:true}).click()
        assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/N2/)
        await page.getByRole('button',{name:'Undo',exact:true}).click()
        await page.getByRole('button',{name:'Visual',exact:true}).click();await ready(page)
      }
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
      const beforeOversize=await area.inputValue()
      await area.fill('あ'.repeat(40000))
      await visible(page.getByRole('alert').filter({hasText:'File exceeds 100 KB.'}))
      assert.equal(await area.inputValue(),beforeOversize)
      await area.fill('flowchart TD\n A[broken')
      await visible(page.getByText('Mermaid validation:',{exact:false}))
      assert.equal(await area.inputValue(),'flowchart TD\n A[broken')
      await download(page,'MMD ↓',async(data)=>assert.equal(data.toString(),'flowchart TD\n A[broken'))
      let blockedRequests=0
      await page.route('**/tracking.gif',route=>{blockedRequests++;return route.abort()})
      await area.fill('flowchart TD\n A[Start]\n style A fill:url(/tracking.gif)')
      await visible(page.getByText('Preview disabled for configuration, HTML, URLs or interactive directives in untrusted source.',{exact:false}))
      assert.equal(blockedRequests,0)
      await page.unroute('**/tracking.gif')
      await area.fill('sequenceDiagram\n Alice->>Bob: Hello')
      await page.getByRole('button',{name:'Visual',exact:true}).click()
      await visible(page.getByRole('button',{name:'Open Source',exact:true}))
      await page.getByRole('button',{name:'Open Source',exact:true}).click()
      await checkSource(page,/Alice->>Bob/)
      await area.fill(draft)
      await page.getByRole('button',{name:'Visual',exact:true}).click()
      await ready(page)
      if(name==='narrow')await page.getByRole('button',{name:'Search',exact:true}).click()
      const search=page.getByPlaceholder('ID or label')
      await search.fill('N1');await page.getByRole('button',{name:'N1 · Process',exact:true}).click()
      await visible(page.getByText('ID: N1',{exact:true}))
      if(name==='narrow'){
        await page.getByRole('combobox',{name:'Connect to node',exact:true}).selectOption('A')
        await page.getByRole('button',{name:'Connect',exact:true}).click()
        await page.getByRole('button',{name:'Source',exact:true}).click()
        await checkSource(page,/N1 --> A/)
        await page.getByRole('button',{name:'Undo',exact:true}).click()
        assert.doesNotMatch(await area.inputValue(),/N1 --> A/)
      }
      await page.getByRole('button',{name:'Preview',exact:true}).click()
      await imageReady(page.getByRole('img',{name:'Mermaid diagram preview'}))
      if(name==='narrow'){
        await page.getByRole('button',{name:'Preview zoom in',exact:true}).tap()
        assert.ok(await page.locator('.mg-preview-scroll').evaluate(e=>e.scrollWidth>e.clientWidth))
        await page.getByRole('button',{name:'Fit preview',exact:true}).tap()
      }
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
      if(name==='desktop'){
        page.once('dialog',dialog=>dialog.accept())
        for(const [label,header] of [['Sequence','sequenceDiagram'],['Class','classDiagram'],['Entity relationship','erDiagram'],['State','stateDiagram-v2'],['Mindmap','mindmap'],['Gantt','gantt'],['Kanban','kanban'],['Architecture','architecture-beta'],['Block','block-beta'],['Pie','pie'],['XY chart','xychart-beta'],['Radar','radar-beta'],['Sankey','sankey-beta'],['Quadrant','quadrantChart'],['Journey','journey'],['Timeline','timeline'],['Git graph','gitGraph'],['Packet','packet-beta'],['Treemap','treemap-beta'],['Requirement','requirementDiagram'],['C4','C4Context'],['Wardley map','wardley-beta'],['Venn','venn-beta'],['Ishikawa','ishikawa-beta'],['Event modeling','eventmodeling'],['Railroad','railroad-ebnf-beta'],['Swimlane','swimlane-beta']]){
          await page.getByRole('button',{name:'Templates',exact:true}).click()
          const picker=page.getByRole('button',{name:new RegExp('^'+label+' ')})
          await picker.click()
          if(label==='Sequence'){
            await visible(page.getByRole('region',{name:'Sequence editor'}))
            await enabled(page.getByRole('button',{name:'Add message',exact:true}))
            await page.getByRole('button',{name:'Jump to add',exact:true}).click()
            const destinations=page.getByRole('group',{name:'Add destinations'})
            await destinations.getByRole('button',{name:/^Add message/}).last().click()
            const message=page.getByRole('textbox',{name:'Message',exact:true}).last()
            await message.fill('Browser added')
            await page.getByRole('button',{name:'Add message',exact:true}).click()
            await visible(page.getByText('Message 3',{exact:true}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Client->>Server: Browser added/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Browser added/)
          }
          if(label==='Class'||label==='Entity relationship'){
            const noun=label==='Class'?'class':'entity'
            await visible(page.getByRole('region',{name:label==='Class'?'Class editor':'ER editor'}))
            await page.getByRole('textbox',{name:'New '+noun+' ID',exact:true}).fill('Extra')
            await page.getByRole('button',{name:'Add '+noun,exact:true}).click()
            await visible(page.locator('.mg-sequence-item-head strong').filter({hasText:/^Extra$/}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,label==='Class'?/class Extra/:/Extra/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Extra/)
          }
          if(label==='State'){
            await visible(page.getByRole('region',{name:'State editor'}))
            await page.getByRole('textbox',{name:'New state ID',exact:true}).fill('Paused')
            await page.getByRole('button',{name:'Add state',exact:true}).click()
            await visible(page.getByText('Paused',{exact:true}).first())
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/state Paused/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Paused/)
          }
          if(label==='Mindmap'){
            await visible(page.getByRole('region',{name:'Mindmap editor'}))
            await page.getByRole('button',{name:'Named child',exact:true}).first().click()
            await page.getByRole('textbox',{name:'New idea label',exact:true}).fill('Named idea')
            await page.getByRole('button',{name:'Add named idea',exact:true}).click()
            await visible(page.getByText('Named idea',{exact:true}).first())
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            await enabled(page.getByRole('button',{name:'Add child',exact:true}).first())
            await page.getByRole('button',{name:'Add child',exact:true}).first().click()
            await visible(page.getByText('New idea 1',{exact:true}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/New idea 1/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/New idea 1/)
          }
          if(label==='Gantt'){
            await visible(page.getByRole('region',{name:'Gantt editor'}))
            await page.getByRole('button',{name:'Add section',exact:true}).click()
            await visible(page.getByText('Section 1',{exact:true}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/section Section 1/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
          }
          if(label==='Kanban'){
            await visible(page.getByRole('region',{name:'Kanban editor'}))
            await page.getByRole('textbox',{name:'New column ID',exact:true}).fill('Done')
            await page.getByRole('textbox',{name:'New column label',exact:true}).fill('Completed')
            await page.getByRole('button',{name:'Add column',exact:true}).click()
            await visible(page.getByRole('region',{name:'Kanban editor'}).locator('strong').filter({hasText:/^Completed$/}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Done\[Completed\]/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
          }
          if(label==='Architecture'||label==='Block'){
            const region=page.getByRole('region',{name:label+' editor'})
            await visible(region)
            const item=label==='Architecture'?'service':'block'
            await region.locator('summary').filter({hasText:new RegExp('^Add '+item+'$')}).click()
            await region.getByRole('textbox',{name:'New '+item+' ID',exact:true}).fill('Extra')
            await region.getByRole('textbox',{name:'New '+item+' Label',exact:true}).fill('Extra item')
            await region.getByRole('button',{name:'Add '+item,exact:true}).click()
            await visible(region.locator('strong').filter({hasText:new RegExp('^'+item+' · Extra$')}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Extra item/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Extra item/)
          }
          if(['Pie','XY chart','Radar','Sankey','Quadrant'].includes(label)){
            const region=page.getByRole('region',{name:label+' editor'})
            await visible(region)
            const spec={
              Pie:['slice',['Label','Value'],['Extra','10']],
              'XY chart':['line',['Values (comma separated)'],['10, 20, 30']],
              Radar:['curve',['Curve ID','Values (comma separated)'],['TeamB','2, 3, 4']],
              Sankey:['flow',['Source','Target','Value'],['Archive','Output','3']],
              Quadrant:['point',['Label','X (0 to 1)','Y (0 to 1)'],['Extra','0.4','0.6']]
            }[label]
            const [type,fields,values]=spec
            await region.locator('summary').filter({hasText:new RegExp('^Add '+type+'$')}).click()
            for(let i=0;i<fields.length;i++)await region.getByRole('textbox',{name:'New '+type+' '+fields[i],exact:true}).fill(values[i])
            await region.getByRole('button',{name:'Add '+type,exact:true}).click()
            await visible(region.locator('strong').filter({hasText:type+' · '+values[0]}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,new RegExp(values[0]))
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),new RegExp(values[0]))
          }
          if(label==='Journey'||label==='Timeline'){
            const region=page.getByRole('region',{name:label+' editor'})
            await visible(region)
            const noun=label==='Journey'?'task':'period'
            await region.getByRole('textbox',{name:'New '+noun+' label',exact:true}).fill('Extra')
            await region.getByRole('textbox',{name:label==='Journey'?'New task actors (comma separated)':'New period events (one per line)',exact:true}).fill(label==='Journey'?'User, Team':'New milestone')
            await region.getByRole('button',{name:'Add '+noun,exact:true}).click()
            await visible(region.locator('strong').filter({hasText:/^Extra$/}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Extra/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Extra/)
          }
          if(['Git graph','Packet','Treemap'].includes(label)){
            const region=page.getByRole('region',{name:label+' editor'})
            await visible(region)
            const spec={'Git graph':['commit',['ID'],['Extra']],Packet:['field',['Start bit','End bit','Label'],['16','23','Extra']],Treemap:['leaf',['Depth','Label','Value'],['1','Extra','10']]}[label]
            const [type,fields,values]=spec
            await region.locator('summary').filter({hasText:new RegExp('^Add '+type+'$')}).click()
            for(let i=0;i<fields.length;i++)await region.getByRole('textbox',{name:'New '+type+' '+fields[i],exact:true}).fill(values[i])
            await region.getByRole('button',{name:'Add '+type,exact:true}).click()
            await visible(region.locator('strong').filter({hasText:new RegExp('^'+type+' · Extra$')}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Extra/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Extra/)
          }
          if(label==='Requirement'||label==='C4'){
            const region=page.getByRole('region',{name:label+' editor'})
            await visible(region)
            await region.locator('summary').filter({hasText:/^Add node$/}).click()
            await region.getByRole('textbox',{name:'New node ID',exact:true}).fill('Extra')
            if(label==='Requirement'){
              await region.getByRole('textbox',{name:'New node requirement ID',exact:true}).fill('2')
              await region.getByRole('textbox',{name:'New node text',exact:true}).fill('Extra requirement')
            }else await region.getByRole('textbox',{name:'New node label',exact:true}).fill('Extra actor')
            await region.getByRole('button',{name:'Add node',exact:true}).click()
            await visible(region.locator('strong').filter({hasText:/ · Extra$/}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Extra/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Extra/)
          }
          if(['Wardley map','Venn','Ishikawa','Event modeling','Railroad','Swimlane'].includes(label)){
            const region=page.getByRole('region',{name:label+' editor'})
            await visible(region)
            const specs={'Wardley map':['component',['Name','Visibility','Evolution'],['Extra','0.4','0.5']],Venn:['set',['ID','Label','Size'],['Extra','Extra','10']],Ishikawa:['cause',['Category','Cause'],['Process','Extra']], 'Event modeling':['frame',['Number','Entity'],['04','Extra']],Railroad:['rule',['Rule','Alternatives'],['Extra','yes, no']],Swimlane:['step',['Lane ID','Node ID','Label'],['Sales','Extra','Extra']]}
            const [type,fields,values]=specs[label]
            await region.locator('summary').filter({hasText:new RegExp('^Add '+type+'$')}).click()
            for(let i=0;i<fields.length;i++)await region.getByRole('textbox',{name:'New '+type+' '+fields[i],exact:true}).fill(values[i])
            await region.getByRole('button',{name:'Add '+type,exact:true}).click()
            await visible(region.locator('strong').filter({hasText:/ · (Extra|04)$/}))
            await page.getByRole('button',{name:'Source',exact:true}).click()
            await checkSource(page,/Extra/)
            await page.getByRole('button',{name:'Undo',exact:true}).click()
            assert.doesNotMatch(await page.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/Extra/)
          }
          const source=page.getByRole('textbox',{name:'Mermaid source',exact:true})
          assert.ok((await source.inputValue()).startsWith(header))
          await page.getByRole('button',{name:'Preview',exact:true}).click()
          await imageReady(page.getByRole('img',{name:'Mermaid diagram preview'}))
          // imageReady requires actual SVG decode and nonzero dimensions.
        }
        await page.getByRole('button',{name:'Templates',exact:true}).click()
        await page.getByRole('button',{name:/^Flowchart Basic flowchart/}).click()
        await ready(page)
      }
      if(name==='desktop'){
        const fence=String.fromCharCode(96).repeat(3),md='Intro\n'+fence+'mermaid\nflowchart TD\n A[Markdown] --> B[End]\n'+fence+'\nTail\n'
        await page.getByRole('button',{name:'Import Markdown',exact:true}).click()
        const picker=page.getByRole('region',{name:'Import Markdown'})
        await picker.locator('input[type=file]').setInputFiles({name:'notes.md',mimeType:'text/markdown',buffer:Buffer.from(md)})
        await picker.getByRole('button',{name:'Open fence at line 2',exact:true}).click()
        await page.getByRole('button',{name:'Source',exact:true}).click()
        const area=page.getByRole('textbox',{name:'Mermaid source',exact:true})
        await area.fill('flowchart TD\n A[Edited] --> B[End]\n')
        await download(page,'Export updated Markdown',async data=>assert.equal(data.toString(),md.replace('Markdown','Edited')))
        let backup
        await download(page,'Backup draft',async data=>{backup=data;assert.equal(JSON.parse(data.toString()).source,'flowchart TD\n A[Edited] --> B[End]\n')})
        await area.fill('flowchart TD\n A[Later]\n')
        page.once('dialog',dialog=>dialog.accept())
        await page.locator('input[accept=".json,application/json"]').setInputFiles({name:'draft.json',mimeType:'application/json',buffer:backup})
        await visible(page.getByText('Recovered draft. Original baseline retained for comparison.',{exact:true}))
        assert.equal(await area.inputValue(),'flowchart TD\n A[Edited] --> B[End]\n')
      }
      console.log('PASS browser '+name+': insert, source undo/redo, invalid draft, unsupported fallback, search, SVG/PNG/Markdown export, responsive panel')
    }catch(error){await page.screenshot({path:join(output,name+'-failure.png')}).catch(()=>{});throw error}
    finally{await context.close()}
  }
  for(const [name,viewport,embedded] of [['small-phone',{width:320,height:568},false],['large-phone',{width:430,height:932},false],['landscape',{width:844,height:390},false],['embedded',{width:1280,height:900},true]]){
    const context=await browser.newContext({viewport,hasTouch:!embedded,isMobile:!embedded})
    const page=await context.newPage()
    try{
      await page.goto(url)
      if(embedded)await page.locator('#root').evaluate(el=>{el.style.width='360px';el.style.height='600px';el.style.marginTop='50px'})
      await visible(page.getByRole('button',{name:'Studio actions',exact:true}))
      const root=page.locator('.dsh-mermaid-studio'),canvas=page.locator('.mg-canvas')
      const [r,c]=await Promise.all([root.boundingBox(),canvas.boundingBox()])
      assert.ok(c.height/r.height>=(name==='landscape'?.50:.64),name+' canvas ratio '+c.height/r.height)
      assert.ok(c.width>=r.width-8,name+' canvas width')
      assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+' no horizontal overflow')
      console.log('MOBILE GEOMETRY',JSON.stringify({name,studio:r,canvas:c,ratio:c.height/r.height}))
      await page.screenshot({path:join(output,name+'-canvas.png')})
      await openActions(page)
      await visible(page.getByRole('button',{name:'Templates',exact:true}))
      await closeActions(page)
      await page.getByRole('button',{name:'Canvas tools',exact:true}).click()
      await page.getByRole('button',{name:'Pan only: off',exact:true}).click()
      await page.getByRole('button',{name:'Canvas tools',exact:true}).click()
      await visible(page.getByRole('button',{name:'Pan only: on',exact:true}))
      await page.getByRole('button',{name:'Canvas tools',exact:true}).click()
    }finally{await context.close()}
  }
  // Desktop docked panes: reproduce the actual embedded layout, not a mobile viewport.
  const dock=await browser.newContext({viewport:{width:1600,height:960}})
  const dockPage=await dock.newPage()
  dockPage.on('pageerror',e=>errors.push('desktop dock: '+e.message))
  try{
    await dockPage.goto(url)
    const root=dockPage.locator('.dsh-mermaid-studio'),canvas=dockPage.locator('.mg-canvas')
    const size=async(width,height)=>{
      await dockPage.locator('#root').evaluate((el,s)=>{el.style.width=s.width+'px';el.style.height=s.height+'px';el.style.marginLeft='auto'}, {width,height})
      await dockPage.waitForFunction(()=>document.querySelector('.dsh-mermaid-studio')?.getAttribute('data-compact')==='true')
      await visible(canvas)
      const [r,c]=await Promise.all([root.boundingBox(),canvas.boundingBox()])
      assert.ok(c.width>=r.width-8,'desktop dock canvas width '+JSON.stringify({r,c}))
      assert.ok(c.height/r.height>=.77,'desktop dock canvas height '+JSON.stringify({r,c}))
      assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'no horizontal root overflow')
      assert.equal(await dockPage.getByRole('complementary',{name:'Shape palette'}).isVisible(),false)
      assert.equal(await dockPage.getByRole('complementary',{name:'Inspector'}).isVisible(),false)
      console.log('DESKTOP DOCK GEOMETRY',JSON.stringify({width,height,studio:r,canvas:c,heightRatio:c.height/r.height,areaRatio:c.height*c.width/(r.height*r.width)}))
      return c
    }
    for(const [w,h] of [[780,750],[960,700],[1100,620],[1400,570]]){
      const before=await size(w,h)
      await dockPage.getByRole('button',{name:'Elements',exact:true}).click()
      await visible(dockPage.getByRole('complementary',{name:'Shape palette'}))
      const palette=await canvas.boundingBox();assert.equal(palette.width,before.width);assert.equal(palette.height,before.height)
      await dockPage.getByRole('button',{name:'Close elements',exact:true}).click()
      await dockPage.getByRole('button',{name:'Inspector',exact:true}).click()
      await visible(dockPage.getByRole('complementary',{name:'Inspector'}))
      const inspector=await canvas.boundingBox();assert.equal(inspector.width,before.width);assert.equal(inspector.height,before.height)
      await dockPage.getByRole('button',{name:'Close inspector',exact:true}).click()
      await dockPage.screenshot({path:join(output,'desktop-dock-'+w+'x'+h+'.png')})
    }
    await size(780,750)
    await enabled(dockPage.getByRole('button',{name:'Quick add node',exact:true}))
    await dockPage.locator('.react-flow__node[data-id="A"] .mg-node-label').click()
    await dockPage.getByRole('button',{name:'Inspector',exact:true}).click()
    const properties=dockPage.getByRole('complementary',{name:'Inspector'})
    await visible(properties.getByText('Node properties',{exact:true}))
    const [panel,view]=await Promise.all([properties.boundingBox(),canvas.boundingBox()])
    assert.ok(panel.width<=201&&panel.height<=350,'compact inspector '+JSON.stringify(panel))
    const label=properties.getByRole('textbox',{name:'Label',exact:true}),fill=properties.getByRole('textbox',{name:'Fill',exact:true}),border=properties.getByRole('textbox',{name:'Border',exact:true})
    await label.fill('Inspector edited')
    await fill.fill('#112233');await border.fill('#445566')
    const resize=dockPage.getByRole('separator',{name:'Inspector panel width'})
    await visible(resize)
    await resize.focus();await resize.press('Home')
    assert.equal(await resize.getAttribute('aria-valuenow'),'180')
    assert.ok((await properties.boundingBox()).width<=181)
    await resize.press('End')
    assert.equal(await resize.getAttribute('aria-valuenow'),'300')
    assert.ok((await properties.boundingBox()).width>=299)
    await resize.press('Enter')
    assert.equal(await resize.getAttribute('aria-valuenow'),'200')
    await properties.getByRole('button',{name:'Horizontal inspector',exact:true}).click()
    const horizontal=await properties.boundingBox()
    assert.ok(horizontal.width>=view.width-14&&horizontal.height<=210,'horizontal inspector '+JSON.stringify(horizontal))
    assert.equal(await label.inputValue(),'Inspector edited')
    assert.equal(await fill.inputValue(),'#112233')
    const horizontalCanvas=await canvas.boundingBox()
    assert.equal(horizontalCanvas.width,view.width);assert.equal(horizontalCanvas.height,view.height)
    await dockPage.screenshot({path:join(output,'desktop-inspector-horizontal.png')})
    await properties.getByRole('button',{name:'Side inspector',exact:true}).click()
    assert.equal(await label.inputValue(),'Inspector edited')
    assert.equal(await border.inputValue(),'#445566')
    assert.ok(await properties.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'no inspector horizontal overflow')
    await enabled(properties.getByRole('button',{name:'Apply',exact:true}))
    await dockPage.screenshot({path:join(output,'desktop-inspector-compact.png')})
    await properties.getByRole('button',{name:'Apply',exact:true}).click()
    await enabled(properties.getByRole('button',{name:'Apply',exact:true}))
    await properties.getByRole('button',{name:'Close inspector',exact:true}).click()
    const closed=await canvas.boundingBox()
    assert.equal(view.width,closed.width);assert.equal(view.height,closed.height)
    await dockPage.getByRole('button',{name:'Source',exact:true}).click()
    await checkSource(dockPage,/Inspector edited/)
    await checkSource(dockPage,/#112233/)
    await checkSource(dockPage,/#445566/)
    await dockPage.getByRole('button',{name:'Undo',exact:true}).click()
    await dockPage.getByRole('button',{name:'Visual',exact:true}).click()
    console.log('PASS DESKTOP INSPECTOR',JSON.stringify({panel,canvas:view}))
    await dockPage.getByRole('button',{name:'Expand',exact:true}).click()
    await dockPage.waitForFunction(()=>document.querySelector('.mg-expanded')?.getBoundingClientRect().width>=1500)
    await visible(dockPage.getByRole('button',{name:'Restore',exact:true}))
    const full=await canvas.boundingBox();assert.ok(full.width>1400)
    await dockPage.screenshot({path:join(output,'desktop-expanded.png')})
    await dockPage.getByRole('button',{name:'Restore',exact:true}).click()
    await dockPage.waitForFunction(()=>!document.querySelector('.mg-expanded'))
    await size(780,750)
    await dockPage.locator('#root').evaluate(el=>{el.style.width='1440px';el.style.height='900px'})
    await dockPage.waitForFunction(()=>document.querySelector('.dsh-mermaid-studio')?.getAttribute('data-compact')==='false')
    await dockPage.getByRole('button',{name:'Focus canvas',exact:true}).click()
    await dockPage.waitForFunction(()=>document.querySelector('.dsh-mermaid-studio')?.getAttribute('data-compact')==='true')
    const focused=await canvas.boundingBox();assert.ok(focused.width>=1432)
    await dockPage.getByRole('button',{name:'Standard layout',exact:true}).click()
    await dockPage.waitForFunction(()=>document.querySelector('.dsh-mermaid-studio')?.getAttribute('data-compact')==='false')
    console.log('PASS DESKTOP DOCK: overlay panels, expanded focus, restored pane, wide workbench toggle')
  }finally{await dock.close()}
  const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true})
  const page=await context.newPage()
  page.on('pageerror',error=>errors.push('workspace: '+error.message))
  const initial='flowchart TD\n A[Start] --> B[End]\n'
  let disk={content:initial,mtimeMs:100},writes=0,injectRace=false
  const requests=[]
  await page.route('**/mock/sidebar/**',async route=>{
    const req=route.request(),u=new URL(req.url())
    const respond=(status,value)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(value)})
    requests.push(u.pathname)
    if(u.pathname==='/mock/sidebar/api/fs.read'){
      const data=req.postDataJSON()
      if(req.method()!=='POST'||data.sessionId!=='fixture-session'||data.cwd!=='/test'||data.path!=='/test/diagram.mmd')return respond(403,{ok:false,error:{message:'bad read scope'}})
      return respond(200,{ok:true,value:{kind:'text',...disk,size:Buffer.byteLength(disk.content)}})
    }
    if(u.pathname==='/mock/sidebar/write'){
      const query=u.searchParams
      if(req.method()!=='POST'||query.get('sessionId')!=='fixture-session'||query.get('cwd')!=='/test'||query.get('path')!=='/test/diagram.mmd')return respond(403,{ok:false,error:{message:'bad write scope'}})
      writes++
      if(injectRace){injectRace=false;disk={content:'flowchart TD\n Race[External]\n',mtimeMs:disk.mtimeMs+1}}
      if(Number(query.get('expectedMtimeMs'))!==disk.mtimeMs)return respond(409,{ok:false,error:{message:'revision mismatch at write'}})
      disk={content:req.postData(),mtimeMs:disk.mtimeMs+1}
      return respond(200,{ok:true,value:{mtimeMs:disk.mtimeMs}})
    }
    return respond(404,{ok:false})
  })
  try{
    await page.goto(url+'/workspace');await ready(page)
    const saveButton=page.getByRole('button',{name:'Save',exact:true})
    const saveReason=page.getByTestId('workspace-save-reason')
    assert.equal(await saveButton.isDisabled(),true)
    assert.match(await saveReason.textContent(),/Source unchanged/)
    const nodeA=page.locator('.react-flow__node[data-id="A"]')
    const labelA=nodeA.locator('.mg-node-label')
    await visible(labelA)
    const box=await labelA.boundingBox(),beforePosition=await nodeA.evaluate(el=>el.style.transform)
    assert.ok(box)
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width/2+65,box.y+box.height/2+28,{steps:10})
    await page.mouse.up()
    await enabled(saveButton)
    const movedPosition=await nodeA.evaluate(el=>el.style.transform)
    assert.notEqual(movedPosition,beforePosition)
    await saveButton.click()
    await visible(page.getByText('Saved to workspace.',{exact:true}))
    assert.equal(writes,1)
    assert.ok(disk.content.startsWith(initial))
    assert.match(disk.content,/%% dsh-mermaid-layout-v1 [0-9a-f]+/)
    await page.reload();await ready(page)
    assert.equal(await nodeA.evaluate(el=>el.style.transform),movedPosition)
    assert.equal(await saveButton.isDisabled(),true)
    disk={content:initial,mtimeMs:disk.mtimeMs+1};writes=0
    await page.getByRole('button',{name:'Reload',exact:true}).click()
    await visible(page.getByText('Reloaded from workspace.',{exact:true}))
    await ready(page)
    await page.getByRole('button',{name:'Quick add node',exact:true}).click()
    await enabled(saveButton)
    assert.match(await saveReason.textContent(),/Ready to save/)
    const quickBar=page.getByRole('group',{name:'Quick selection actions',exact:true})
    await enabled(quickBar.getByRole('button',{name:'Edit',exact:true}))
    await quickBar.getByRole('button',{name:'Edit',exact:true}).click()
    await quickBar.getByRole('textbox',{name:'Quick label'}).fill('Workspace visual edit')
    await quickBar.getByRole('button',{name:'Apply label',exact:true}).click()
    await enabled(saveButton)
    await page.getByRole('button',{name:'Source',exact:true}).click()
    await checkSource(page,/Workspace visual edit/)
    await saveButton.click()
    await visible(page.getByText('Saved to workspace.',{exact:true}))
    assert.match(disk.content,/Workspace visual edit/)
    assert.equal(await saveButton.isDisabled(),true)
    assert.equal(writes,1)
    disk={content:initial,mtimeMs:disk.mtimeMs+1};writes=0
    await page.getByRole('button',{name:'Reload',exact:true}).click()
    await visible(page.getByText('Reloaded from workspace.',{exact:true}))
    await page.getByRole('button',{name:'Source',exact:true}).click()
    const area=page.getByRole('textbox',{name:'Mermaid source',exact:true})
    assert.equal(await area.inputValue(),initial)
    const saved='flowchart LR\n A[Saved] --> B[End]\n'
    await area.fill(saved)
    await page.getByRole('button',{name:'Save',exact:true}).click()
    await visible(page.getByText('Saved to workspace.',{exact:true}))
    assert.equal(disk.content,saved);assert.equal(writes,1)
    const draft='flowchart TD\n Draft[Unsaved]\n'
    await area.fill(draft)
    disk={content:'flowchart TD\n External[Disk]\n',mtimeMs:disk.mtimeMs+1}
    await page.getByRole('button',{name:'Save',exact:true}).click()
    await visible(page.getByText('File changed on disk.',{exact:false}))
    assert.equal(writes,1);assert.equal(await area.inputValue(),draft)
    await download(page,'MMD ↓',async data=>assert.equal(data.toString(),draft))
    page.once('dialog',dialog=>dialog.dismiss())
    await page.getByRole('button',{name:'Reload',exact:true}).click()
    assert.equal(await area.inputValue(),draft)
    page.once('dialog',dialog=>dialog.accept())
    await page.getByRole('button',{name:'Reload',exact:true}).click()
    await visible(page.getByText('Reloaded from workspace.',{exact:true}))
    assert.equal(await area.inputValue(),disk.content)
    await area.fill(draft)
    injectRace=true
    await page.getByRole('button',{name:'Save',exact:true}).click()
    await visible(page.getByText('revision mismatch at write',{exact:true}))
    assert.equal(await area.inputValue(),draft);assert.equal(writes,2)
    assert.match(disk.content,/Race\[External\]/)
    await page.getByRole('button',{name:'Compare disk',exact:true}).click()
    const conflict=page.getByRole('region',{name:'Workspace conflict review'})
    await visible(conflict.getByText('Changes overlap.',{exact:false}))
    assert.equal(await conflict.getByRole('button',{name:'Adopt resolved draft',exact:true}).isEnabled(),false)
    const merged='flowchart TD\n Merged[Resolved]\n'
    await conflict.getByRole('textbox',{name:'Resolved Mermaid source'}).fill(merged)
    await conflict.getByRole('button',{name:'Adopt resolved draft',exact:true}).click()
    await visible(page.getByText('Resolved draft adopted. No file was written.',{exact:true}))
    assert.equal(await area.inputValue(),merged);assert.equal(writes,2)
    assert.match(disk.content,/Race\[External\]/)
    await page.getByRole('button',{name:'Save',exact:true}).click()
    await visible(page.getByText('Saved to workspace.',{exact:true}))
    assert.equal(disk.content,merged);assert.equal(writes,3)
    assert.ok(requests.includes('/mock/sidebar/api/fs.read'))
    await page.screenshot({path:join(output,'workspace-conflict.png')})
    console.log('PASS mocked workspace: scoped routes, save, preflight conflict, reload cancel/confirm, draft export, write-time race rejection')
  }catch(error){await page.screenshot({path:join(output,'workspace-failure.png')}).catch(()=>{});throw error}
  finally{await context.close()}
  for(const [name,viewport] of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]]){
    const ctx=await browser.newContext({viewport,hasTouch:name==='mobile',isMobile:name==='mobile'}),p=await ctx.newPage()
    p.on('pageerror',e=>errors.push('interaction '+name+': '+e.message))
    try{
      await p.goto(url)
      const add=p.getByRole('button',{name:'Quick add node',exact:true}),bar=p.getByRole('group',{name:'Quick selection actions',exact:true})
      await enabled(add);const before=await p.locator('.mg-canvas').boundingBox()
      const click=async locator=>{if(name==='mobile')await locator.tap();else await locator.click()}
      await click(add);await enabled(bar.getByRole('button',{name:'+ Next',exact:true}))
      await click(bar.getByRole('button',{name:'Edit',exact:true}))
      await bar.getByRole('textbox',{name:'Quick label'}).fill('Quick test')
      await click(bar.getByRole('button',{name:'Apply label',exact:true}))
      await enabled(bar.getByRole('button',{name:'+ Next',exact:true}))
      await click(bar.getByRole('button',{name:'+ Next',exact:true}))
      await enabled(bar.getByRole('button',{name:'Delete selected',exact:true}))
      const after=await p.locator('.mg-canvas').boundingBox()
      assert.equal(after.height,before.height)
      await p.screenshot({path:join(output,'interaction-'+name+'.png')})
      await click(p.getByRole('button',{name:'Source',exact:true}))
      await checkSource(p,/N1 --> N2/)
      await checkSource(p,/Quick test/)
      await click(p.getByRole('button',{name:'Undo',exact:true}))
      assert.doesNotMatch(await p.getByRole('textbox',{name:'Mermaid source',exact:true}).inputValue(),/N2/)
      await click(p.getByRole('button',{name:'Visual',exact:true}))
      await enabled(add)
      await action(p,'Commands')
      const cp=p.getByRole('region',{name:'Command palette'})
      await cp.getByRole('textbox',{name:'Search commands'}).fill('add process')
      await click(cp.getByRole('button',{name:'Add process',exact:true}))
      await enabled(bar.getByRole('button',{name:'+ Next',exact:true}))
      await click(p.getByRole('button',{name:'Source',exact:true}))
      await checkSource(p,/N2/)
      await click(p.getByRole('button',{name:'Visual',exact:true}));await enabled(add)
      await click(p.getByRole('button',{name:'Add named node',exact:true}))
      const named=p.getByRole('form',{name:'Create named node'})
      await named.getByRole('textbox',{name:'New node label'}).fill('Named process')
      await click(named.getByRole('button',{name:'Create node',exact:true}))
      await enabled(bar.getByRole('button',{name:'+ Next',exact:true}))
      await click(p.getByRole('button',{name:'Source',exact:true}));await checkSource(p,/Named process/)
      console.log('PASS UX INTERACTION '+name+' add=1 edit=2+input connected-next=1 after selection; one undo; named creation; unchanged canvas height '+after.height)
    }finally{await ctx.close()}
  }
  const connectionContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const touch=await connectionContext.newPage()
  touch.on('pageerror',e=>errors.push('touch connections: '+e.message))
  try{
    await touch.goto(url)
    await enabled(touch.getByRole('button',{name:'Quick add node',exact:true}))
    const bar=touch.getByRole('group',{name:'Quick selection actions',exact:true})
    await touch.locator('.react-flow__node[data-id="C"] .mg-node-label').tap()
    await bar.getByRole('button',{name:'Connect node',exact:true}).tap()
    await visible(touch.getByText('Tap a target node',{exact:false}))
    await touch.locator('.react-flow__node[data-id="A"] .mg-node-label').tap()
    await enabled(bar.getByRole('button',{name:'+ Next',exact:true}))
    await touch.getByRole('button',{name:'Source',exact:true}).tap()
    await checkSource(touch,/C --> A/)
    await touch.getByRole('button',{name:'Visual',exact:true}).tap()
    await enabled(touch.getByRole('button',{name:'Quick add node',exact:true}))
    await touch.locator('.react-flow__node[data-id="C"] .mg-node-label').tap()
    await bar.getByRole('button',{name:'More actions',exact:true}).tap()
    await bar.getByRole('button',{name:/^Connections /}).tap()
    await bar.getByRole('button',{name:'C → A',exact:true}).tap()
    await enabled(bar.getByRole('button',{name:'Delete selected',exact:true}))
    await touch.screenshot({path:join(output,'mobile-edge-actions.png')})
    await bar.getByRole('button',{name:'Delete selected',exact:true}).tap()
    await bar.waitFor({state:'hidden',timeout:20000})
    await touch.getByRole('button',{name:'Source',exact:true}).tap()
    const area=touch.getByRole('textbox',{name:'Mermaid source',exact:true})
    assert.doesNotMatch(await area.inputValue(),/C --> A/)
    assert.match(await area.inputValue(),/A\["Start"\]/)
    assert.match(await area.inputValue(),/C\[/)
    await touch.getByRole('button',{name:'Undo',exact:true}).tap()
    await checkSource(touch,/C --> A/)
    console.log('PASS UX MOBILE CONNECTION: source select + Connect + target, connection list selection, quick delete, one undo')
  }finally{await connectionContext.close()}
  // Shared structured navigation on real narrow emulation and desktop; no source mutations on jump.
  for(const [name,viewport] of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]]){
    const context=await browser.newContext({viewport,hasTouch:name==='mobile',isMobile:name==='mobile'})
    const p=await context.newPage()
    p.on('pageerror',error=>errors.push('structured navigation '+name+': '+error.message))
    try{
      await p.goto(url)
      for(const [label,section,add] of [['Sequence','Messages and fragments','Add message'],['Mindmap','Mindmap tree','Named child'],['Pie','Pie','Add']]){
        await action(p,'Templates')
        await p.getByRole('button',{name:new RegExp('^'+label+' ')}).click()
        const editor=p.locator('.mg-sequence-editor')
        await visible(editor)
        const before=await editor.boundingBox()
        await p.getByRole('button',{name:'Find section',exact:true}).click()
        const sections=p.getByRole('group',{name:'Section destinations'})
        await sections.getByRole('textbox',{name:'Filter destinations'}).fill(section)
        await sections.getByRole('button',{name:new RegExp('^'+section,'i')}).first().click()
        if(label==='Pie')await visible(editor.locator('summary').filter({hasText:/^Add /}).first())
        else await enabled(editor.getByRole('button',{name:new RegExp('^'+add,'i')}).first())
        await p.getByRole('button',{name:'Jump to add',exact:true}).click()
        const adds=p.getByRole('group',{name:'Add destinations'})
        await adds.getByRole('textbox',{name:'Filter destinations'}).fill('unmatched destination 123')
        await visible(adds.getByText('No matching destinations.'))
        await adds.getByRole('textbox',{name:'Filter destinations'}).fill(add)
        await adds.getByRole('button',{name:new RegExp('^'+add,'i')}).first().click()
        assert.equal(await adds.count(),0)
        const after=await editor.boundingBox()
        assert.ok(before&&after&&Math.abs(before.width-after.width)<2&&Math.abs(before.height-after.height)<2,'Navigation must not resize editor')
        if(label==='Mindmap')assert.equal(await editor.getByRole('textbox',{name:'New idea label'}).count(),0,'Navigation must not execute add action')
        await p.getByRole('button',{name:'Find section',exact:true}).click()
        await p.getByRole('textbox',{name:'Filter destinations'}).press('Escape')
        assert.equal(await sections.count(),0)
        assert.equal(await p.getByRole('button',{name:'Find section',exact:true}).getAttribute('aria-expanded'),'false')
        await p.screenshot({path:join(output,'structured-'+name+'-'+label.toLowerCase()+'.png')})
      }
    }finally{await context.close()}
  }

  // All diagram families in a narrow touch pane: open templates, decode preview,
  // return to the actual editor. Structured preview retains unapplied form input.
  const allMobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const allPage=await allMobile.newPage()
  allPage.on('pageerror',error=>errors.push('all-family mobile: '+error.message))
  try{
    await allPage.goto(url)
    await allPage.getByRole('button',{name:'Diagram families',exact:true}).click()
    const catalog=allPage.getByRole('region',{name:'Diagram families',exact:true})
    assert.equal(await catalog.getByRole('button').filter({has:allPage.locator('strong')}).count(),28)
    await catalog.getByRole('textbox',{name:'Search diagram families'}).fill('mindmap')
    await catalog.getByRole('button',{name:/^Mindmap/}).click()
    await imageReady(catalog.getByRole('img',{name:'Mindmap example'}))
    await catalog.getByRole('button',{name:'Close diagram families'}).click()
    const families=['Flowchart','Sequence','Class','Entity relationship','State','Mindmap','Gantt','Kanban','Architecture','Block','Pie','XY chart','Radar','Sankey','Quadrant','Journey','Timeline','Git graph','Packet','Treemap','Requirement','C4','Wardley map','Venn','Ishikawa','Event modeling','Railroad','Swimlane']
    for(const label of families){
      await action(allPage,'Templates')
      await allPage.getByRole('button',{name:new RegExp('^'+label+' ')}).click()
      if(label==='Flowchart'){
        await allPage.getByRole('button',{name:'Preview',exact:true}).click()
        await imageReady(allPage.getByRole('img',{name:'Mermaid diagram preview'}))
        await allPage.getByRole('button',{name:'Visual',exact:true}).click()
        await visible(allPage.locator('.mg-canvas'))
        continue
      }
      const editor=allPage.locator('.mg-sequence-editor')
      await visible(editor)
      if(label==='Sequence'){
        await enabled(editor.getByRole('button',{name:'Add message',exact:true}).last())
        await editor.getByRole('textbox',{name:'Message',exact:true}).last().fill('Unapplied preview draft')
      }
      await allPage.getByRole('button',{name:'Diagram preview',exact:true}).click()
      const previewPanel=allPage.getByRole('region',{name:'Structured diagram preview'})
      await imageReady(previewPanel.getByRole('img',{name:'Mermaid diagram preview'}))
      await previewPanel.getByRole('button',{name:'Preview zoom in'}).click()
      await previewPanel.getByRole('button',{name:'Fit preview'}).click()
      await allPage.getByRole('button',{name:'Back to editor',exact:true}).click()
      await visible(editor)
      if(label==='Sequence'){
        assert.equal(await editor.getByRole('textbox',{name:'Message',exact:true}).last().inputValue(),'Unapplied preview draft')
        await allPage.getByRole('button',{name:'Source',exact:true}).click()
        assert.doesNotMatch(await allPage.getByRole('textbox',{name:'Mermaid source'}).inputValue(),/Unapplied preview draft/)
        await allPage.getByRole('button',{name:'Visual',exact:true}).click()
      }
    }
    console.log('PASS all 28 mobile diagram families: template, decoded preview, zoom, return to editor, unapplied draft preservation')
  }finally{await allMobile.close()}

  const navContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const navPage=await navContext.newPage()
  navPage.on('pageerror',error=>errors.push('workspace navigation: '+error.message))
  const tick=String.fromCharCode(96).repeat(3),notes='Intro\n'+tick+'mermaid\nflowchart TD\n A[First]\n'+tick+'\nBetween\n'+tick+'mermaid\nflowchart LR\n B[Second]\n'+tick+'\nTail\n'
  const files=new Map([['/test/notes.md',{content:notes,mtimeMs:1}],['/test/existing.mmd',{content:'flowchart TD\n A[Existing]\n',mtimeMs:1}]])
  let createCount=0,writeCount=0
  await navPage.route('**/mock/sidebar/**',async route=>{
    const req=route.request(),u=new URL(req.url()),body=u.pathname.endsWith('/write')?Object.fromEntries(u.searchParams):req.postDataJSON()
    const respond=(status,value)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(value)})
    const ok=value=>respond(200,{ok:true,value})
    const fail=(status,message)=>respond(status,{ok:false,error:{message}})
    assert.equal(body.sessionId,'fixture-session');assert.equal(body.cwd,'/test')
    if(u.pathname.endsWith('/session.cwd'))return ok({sessionId:'fixture-session',cwd:'/test'})
    if(u.pathname.endsWith('/fs.tree')){
      const parent=body.path
      if(!['/test','/test/diagrams'].includes(parent))return fail(403,'outside root')
      const rows=[...files.keys()].filter(p=>p.slice(0,p.lastIndexOf('/'))===parent).map(p=>({path:p,name:p.split('/').pop(),isDir:false,hidden:false,isSymlink:false,broken:false}))
      if(parent==='/test')rows.push({path:'/test/diagrams',name:'diagrams',isDir:true,hidden:false,isSymlink:false,broken:false},{path:'/test/link',name:'link',isDir:true,hidden:false,isSymlink:true,broken:false})
      return ok({path:parent,entries:rows,truncated:false})
    }
    if(u.pathname.endsWith('/fs.createFile')){
      createCount++;const path=body.path+'/'+body.name
      if(files.has(path))return fail(409,'already exists')
      files.set(path,{content:'',mtimeMs:1});return ok({path})
    }
    const file=files.get(body.path)
    if(!file)return fail(404,'not found')
    if(u.pathname.endsWith('/fs.read'))return ok({kind:'text',...file,size:Buffer.byteLength(file.content)})
    if(u.pathname.endsWith('/write')){
      if(Number(body.expectedMtimeMs)!==file.mtimeMs)return fail(409,'revision mismatch')
      writeCount++;files.set(body.path,{content:req.postData(),mtimeMs:file.mtimeMs+1});return ok({mtimeMs:file.mtimeMs+1})
    }
    return fail(404,'unknown route')
  })
  try{
    await navPage.goto(url+'/workspace?navigation=1')
    await visible(navPage.getByRole('button',{name:'Studio actions'}))
    await navPage.getByRole('button',{name:'Source',exact:true}).click()
    const area=navPage.getByRole('textbox',{name:'Mermaid source',exact:true})
    const draft='flowchart TD\n A[New copy]\n'
    await area.fill(draft)
    await action(navPage,'Save to Workspace')
    const savePicker=navPage.getByRole('region',{name:'Save to Workspace',exact:true})
    await visible(savePicker.getByRole('button',{name:'Folder · diagrams',exact:true}))
    assert.equal(await savePicker.getByRole('button',{name:'Folder · link',exact:true}).count(),0)
    await savePicker.getByRole('button',{name:'Folder · diagrams',exact:true}).click()
    await enabled(savePicker.getByRole('button',{name:'Create and save copy',exact:true}))
    await savePicker.getByRole('textbox',{name:'New filename'}).fill('copy.mmd')
    navPage.once('dialog',dialog=>dialog.accept())
    await savePicker.getByRole('button',{name:'Create and save copy',exact:true}).click()
    await visible(savePicker.getByText('Saved new file: /test/diagrams/copy.mmd',{exact:false}))
    assert.equal(files.get('/test/diagrams/copy.mmd').content,draft);assert.equal(await area.inputValue(),draft)
    await savePicker.getByRole('button',{name:'Close workspace picker',exact:true}).click()
    await action(navPage,'Save to Workspace')
    await visible(savePicker.getByRole('button',{name:'Folder · diagrams',exact:true}))
    await savePicker.getByRole('textbox',{name:'New filename'}).fill('existing.mmd')
    navPage.once('dialog',dialog=>dialog.accept())
    await savePicker.getByRole('button',{name:'Create and save copy',exact:true}).click()
    await visible(savePicker.getByRole('alert').filter({hasText:'already exists'}))
    assert.equal(writeCount,1);assert.equal(createCount,2)
    await savePicker.getByRole('button',{name:'Close workspace picker',exact:true}).click()
    await action(navPage,'Open from Workspace')
    const openPicker=navPage.getByRole('region',{name:'Open from Workspace',exact:true})
    await openPicker.getByRole('button',{name:'File · notes.md',exact:true}).click()
    await navPage.getByRole('button',{name:/Edit Mermaid block at line 2/}).click()
    await navPage.getByRole('button',{name:'Source',exact:true}).click()
    await area.fill('flowchart TD\n A[Edited first]\n')
    await navPage.getByRole('button',{name:'Save',exact:true}).click()
    await visible(navPage.getByText('Saved to workspace.',{exact:true}))
    assert.equal(files.get('/test/notes.md').content,notes.replace('A[First]','A[Edited first]'))
    await area.fill('flowchart TD\n A[Unsaved]\n')
    const originalDraft=await area.inputValue()
    await navPage.getByRole('button',{name:'Diagram families',exact:true}).click()
    const catalog=navPage.getByRole('region',{name:'Diagram families',exact:true})
    await catalog.getByRole('textbox',{name:'Search diagram families'}).fill('sequence')
    await catalog.getByRole('button',{name:/^Sequence/}).click()
    await imageReady(catalog.getByRole('img',{name:'Sequence example'}))
    assert.equal(await catalog.getByRole('button',{name:'Use in this draft',exact:true}).count(),0)
    await catalog.getByRole('button',{name:'Create in new tab',exact:true}).click()
    await navPage.getByRole('button',{name:'Source',exact:true}).click()
    const newSource=navPage.getByRole('textbox',{name:'Mermaid source',exact:true})
    assert.match(await newSource.inputValue(),/^sequenceDiagram/)
    await newSource.fill('sequenceDiagram\n participant NewDraft\n')
    await navPage.getByRole('button',{name:'Return to original draft',exact:true}).click()
    assert.equal(await area.inputValue(),originalDraft)
    assert.equal(writeCount,2)
    console.log('PASS workspace catalog: independent family draft, original unsaved source and disk unchanged')
    const current=files.get('/test/notes.md');files.set('/test/notes.md',{content:current.content.replace('Tail','External tail'),mtimeMs:current.mtimeMs+1})
    await navPage.getByRole('button',{name:'Save',exact:true}).click()
    await visible(navPage.getByText('File changed on disk.',{exact:false}))
    assert.equal(writeCount,2);assert.match(files.get('/test/notes.md').content,/External tail/)
    await navPage.screenshot({path:join(output,'workspace-markdown-mobile.png')})
    console.log('PASS workspace navigation: scoped folder list, symlink exclusion, exclusive copy, existing file refusal, selected Markdown fence and external conflict')
  }finally{await navContext.close()}
  await (await import('node:fs/promises')).writeFile(join(output,'render-profile.json'),JSON.stringify({version:1,measurements:profile},null,2))
  assert.deepEqual(errors,[],'Unexpected uncaught browser errors')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await rm(fixtureDir,{recursive:true,force:true})}
