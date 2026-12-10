/** Serial execution with cooperative cancellation before and after owned work.
 * Running third-party work is not interrupted; it settles before the next job. */
export function createRenderQueue(){
  let tail:Promise<unknown>=Promise.resolve()
  return function enqueue<T>(job:()=>Promise<T>,signal?:AbortSignal):Promise<T>{
    const task=tail.then(async()=>{signal?.throwIfAborted();const result=await job();signal?.throwIfAborted();return result})
    tail=task.catch(()=>{})
    return task
  }
}
