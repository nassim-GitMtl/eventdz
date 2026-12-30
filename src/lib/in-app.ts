/**
 * Inside the EventDZ iPhone and Android apps the site should behave like an app,
 * not a web page. Both shells add "EventDZMobile" to their user agent
 * (mobile/ios EventDZWebView.swift, mobile/android MainActivity.java).
 */

const APP_MARK = 'EventDZMobile'

/** The apps' viewport: no pinch or double-tap zoom, no zoom on focus; the keyboard still resizes the page. */
export const IN_APP_VIEWPORT = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, interactive-widget=resizes-content'

export function isAppUserAgent(userAgent: string): boolean {
  return userAgent.includes(APP_MARK)
}

/**
 * Runs in <head> before the first paint: marks <html class="in-app"> for the
 * in-app CSS and locks the viewport. A browser keeps zoom (layout.tsx viewport).
 * The observer re-locks it if Next re-renders the viewport tag on navigation.
 */
export const IN_APP_SCRIPT = `(function(){if(navigator.userAgent.indexOf(${JSON.stringify(APP_MARK)})<0)return;document.documentElement.classList.add('in-app');var want=${JSON.stringify(IN_APP_VIEWPORT)};function lock(){var tags=document.querySelectorAll('meta[name="viewport"]');for(var i=0;i<tags.length;i++){if(tags[i].content!==want)tags[i].content=want}}lock();new MutationObserver(lock).observe(document.head,{childList:true,subtree:true,attributes:true,attributeFilter:['content']})})();`
