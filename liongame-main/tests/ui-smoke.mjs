import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:600,height:1300}});
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 await page.route('https://fonts.gstatic.com/**',r=>r.abort());
 const waitFor = async fn => { for(let i=0;i<100;i++) { if(await page.evaluate(fn)) return; await page.waitForTimeout(100); } throw new Error('UI state timeout'); };
 await page.goto('http://127.0.0.1:8080/',{waitUntil:'domcontentloaded'});
 await waitFor(async()=>{const {game}=await import('/src/main.ts');return game?.scene.isActive('Start');});
 await page.mouse.click(174,1030); await page.waitForTimeout(300);
 await page.mouse.click(300,665);
 await page.locator('.nickname-dialog input').fill('테스트호스트');
 await page.locator('.nickname-dialog button[type=submit]').click();
 await waitFor(async()=>{const {remote}=await import('/src/game/remote.ts');return remote.snapshot?.meta.phase==='lobby';});
 await waitFor(async()=>{const {game}=await import('/src/main.ts');return game.scene.getScene('Start').children.list.flatMap(x=>x.list??[]).some(x=>x.text?.includes('방 코드:'));});
 const lobbyTexts=await page.evaluate(async()=>{const {game}=await import('/src/main.ts');return game.scene.getScene('Start').children.list.flatMap(x=>x.list??[]).map(x=>x.text??'').join('\n');});
 assert.match(lobbyTexts,/방 코드:/);
 assert.match(lobbyTexts,/테스트호스트/);
 await page.screenshot({path:'tests/lobby.png'});
 await page.mouse.click(300,965); await page.waitForTimeout(500);
 await page.mouse.click(300,485);
 await waitFor(async()=>{const {game}=await import('/src/main.ts');return game.scene.isActive('Game');});
 await waitFor(async()=>{const {game}=await import('/src/main.ts');return game.scene.getScene('Game').children.list.some(x=>x.text==='봇 2');});
 const names=await page.evaluate(async()=>{const {game}=await import('/src/main.ts');return game.scene.getScene('Game').children.list.map(x=>x.text??'');});
 assert(names.includes('봇 2'));
 await page.screenshot({path:'tests/nicknames-and-bots.png'});
 console.log('PASS: actual UI create/nickname/lobby/leave and bot game with marble nicknames');
} finally {await browser.close();}
