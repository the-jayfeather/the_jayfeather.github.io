// 番茄简谱 · 服务器爬取 + 在线中转  后台脚本
// 作用一：在网页版里弹出导出面板
// 作用二：本地版番茄制谱（file://）通过 bridge.js 发来的请求，由这里代为请求服务器
//         （扩展有 host 权限，不受浏览器跨域限制）

var SITE = 'http://zhipu.lezhi99.com'

chrome.action.onClicked.addListener(function (tab) {
  if (!tab || typeof tab.id !== 'number') return
  chrome.tabs.sendMessage(tab.id, { type: 'fq-show' }, function () {
    void chrome.runtime.lastError
  })
})

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || msg.__fq !== 'req') return
  handleRequest(msg)
    .then(function (r) {
      sendResponse({ ok: true, text: r.text, status: r.status })
    })
    .catch(function (e) {
      sendResponse({ ok: false, err: String((e && e.message) || e) })
    })
  return true
})

function buildInit(msg) {
  var init = {
    method: msg.method || 'GET',
    credentials: 'include',
    cache: 'no-store',
    redirect: 'follow',
    headers: Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, msg.headers || {}),
  }
  if (msg.body) {
    init.body = msg.body
    if (!init.headers['Content-Type'] && !init.headers['content-type']) {
      init.headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8'
    }
  }
  return init
}

async function directFetch(msg) {
  var url = /^https?:/i.test(msg.path) ? msg.path : SITE + msg.path
  var r = await fetch(url, buildInit(msg))
  var text = await r.text()
  return { text: text, status: r.status }
}

// 实在拿不到登录态时，借用网页版自己的页面上下文发请求（同源、带上会话）
async function viaSiteTab(msg) {
  var tabs = await chrome.tabs.query({ url: SITE + '/*' })
  var tab = tabs && tabs[0]
  if (!tab) {
    tab = await chrome.tabs.create({ url: SITE + '/Zhipu-index.html', active: false })
    await waitTabComplete(tab.id, 15000)
  }
  await waitTabComplete(tab.id, 8000)
  return await new Promise(function (resolve, reject) {
    chrome.tabs.sendMessage(
      tab.id,
      { type: 'fq-fetch', path: msg.path, method: msg.method, body: msg.body, headers: msg.headers },
      function (res) {
        var err = chrome.runtime.lastError
        if (err || !res) {
          reject(new Error('SITE_TAB_UNAVAILABLE'))
          return
        }
        if (!res.ok) {
          reject(new Error(res.err || 'SITE_TAB_ERROR'))
          return
        }
        resolve({ text: res.text, status: res.status })
      },
    )
  })
}

function waitTabComplete(tabId, timeout) {
  return new Promise(function (resolve) {
    var done = false
    var timer = setTimeout(finish, timeout)
    function finish() {
      if (done) return
      done = true
      clearTimeout(timer)
      chrome.tabs.onUpdated.removeListener(onUpd)
      resolve()
    }
    function onUpd(id, info) {
      if (id === tabId && info && info.status === 'complete') finish()
    }
    chrome.tabs.onUpdated.addListener(onUpd)
    chrome.tabs.get(tabId, function (t) {
      void chrome.runtime.lastError
      if (t && t.status === 'complete') finish()
    })
  })
}

async function handleRequest(msg) {
  var first = await directFetch(msg)
  // 请求本身失败（比如被会话拦住）时，借网页版标签页再试一次
  if (/未登录|登录已超时|请先登录/.test(first.text) && !/login/i.test(msg.path) && !msg.noTabFallback) {
    try {
      var second = await viaSiteTab(msg)
      if (second && second.text && !/未登录|登录已超时|请先登录/.test(second.text)) return second
    } catch (e) {}
  }
  return first
}
