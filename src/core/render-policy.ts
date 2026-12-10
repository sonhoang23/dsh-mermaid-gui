import {ensureTextSize} from './workspace'
/** Shared renderer/inspection boundary. No network, HTML, configuration override or external resources. */
export function assertRenderSafe(source:string):void{
  ensureTextSize(source)
  if(/^\s*---|%%\s*\{|(?:https?|ftp|file|data|javascript):|\/\/|<\s*\/?[a-z][^>]*>|\bclick\s+|\b(?:img|image)\s*:/im.test(source)){
    throw Error('Preview disabled for configuration, HTML, URLs or interactive directives in untrusted source.')
  }
}
