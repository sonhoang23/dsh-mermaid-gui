import {describe,it,expect,vi} from 'vitest'
import {createRenderQueue} from '../src/core/render-queue'
describe('serial cancellable rendering',()=>{
 it('skips aborted queued work and keeps following work alive',async()=>{const enqueue=createRenderQueue(),c=new AbortController();let finish!:()=>void;const first=enqueue(()=>new Promise<void>(resolve=>{finish=resolve}));const skipped=vi.fn(async()=>42),p=enqueue(skipped,c.signal);const failure=expect(p).rejects.toThrow();c.abort();await Promise.resolve();finish();await first;await failure;expect(skipped).not.toHaveBeenCalled();expect(await enqueue(async()=>7)).toBe(7)})
 it('does not overlap a running aborted job',async()=>{const enqueue=createRenderQueue(),c=new AbortController();let finish!:()=>void;const first=enqueue(()=>new Promise<void>(resolve=>{finish=resolve}),c.signal);const failure=expect(first).rejects.toThrow(),next=vi.fn(async()=>1),second=enqueue(next);await Promise.resolve();c.abort();expect(next).not.toHaveBeenCalled();finish();await failure;expect(await second).toBe(1)})
})
