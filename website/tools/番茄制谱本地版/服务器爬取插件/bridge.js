// 注入到本地版番茄制谱（file:// 页面）的中转桥
// 页面用 window.postMessage 发请求 → 这里转给后台 → 后台代请求服务器 → 结果原样回给页面
;(function () {
  if (window.__fqBridgeLoaded) return
  window.__fqBridgeLoaded = true

  window.addEventListener('message', function (e) {
    var d = e.data
    if (!d || typeof d !== 'object') return

    if (d.__fq === 'ping') {
      window.postMessage({ __fq: 'pong' }, '*')
      return
    }
    if (d.__fq !== 'req' || !d.id) return

    try {
      chrome.runtime.sendMessage(
        {
          __fq: 'req',
          path: d.path,
          method: d.method,
          body: d.body,
          headers: d.headers,
        },
        function (res) {
          var err = chrome.runtime.lastError
          if (err || !res) {
            window.postMessage({ __fq: 'res', id: d.id, err: 'EXT_UNAVAILABLE' }, '*')
            return
          }
          if (!res.ok) {
            window.postMessage({ __fq: 'res', id: d.id, err: res.err || 'EXT_ERROR' }, '*')
            return
          }
          window.postMessage({ __fq: 'res', id: d.id, text: res.text, status: res.status }, '*')
        },
      )
    } catch (ex) {
      window.postMessage({ __fq: 'res', id: d.id, err: 'EXT_EXCEPTION' }, '*')
    }
  })
})()
