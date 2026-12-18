import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const p=await b.newPage({viewport:{width:960,height:540}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{Element.prototype.requestPointerLock=()=>Promise.reject(new Error('unavailable'))})
  await p.goto(pathToFileURL('BreakALeg.html').href)
  await p.locator('[data-do="new"]').click()
  await p.waitForSelector('#score:not(:empty)')
  await p.keyboard.press('f')
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('도보'))
  const snap=async id=>{
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    await p.screenshot({path:'qa/orbit-'+id+'.jpg',quality:90})
  }
  await snap('back')
  await p.keyboard.press('q')
  await snap('front')
  await p.keyboard.press('r')
  await p.mouse.move(480,270)
  await p.mouse.move(193,270)
  await snap('side')
  await p.mouse.move(1,270)
  await p.waitForTimeout(400)
  await snap('edge')
  await p.keyboard.press('r')
  await p.keyboard.down('ArrowRight')
  await p.waitForTimeout(600)
  await p.keyboard.up('ArrowRight')
  await snap('arrow')
  assert.deepEqual(errors,[])
  console.log('Unlocked mouse, Q/R, edge orbit, arrows rendered')
}finally{await b.close()}
