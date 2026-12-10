import {pathKey} from '../core/workspace-navigation'
import type {Scope} from './workspace-fs'
/** Instance-local recent paths only; no persistent storage or cross-session cache. */
export function recentScope(scope:Scope):string{return scope.sessionId+'\0'+(scope.cwd??'')}
export function rememberRecent(paths:string[],path:string):string[]{return [path,...paths.filter(p=>pathKey(p)!==pathKey(path))].slice(0,8)}
