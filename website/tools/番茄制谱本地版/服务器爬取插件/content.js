(function () {
  if (window.__FQ_PLUGIN_READY) return
  window.__FQ_PLUGIN_READY = true

  var CFG = { delay: 1200, tag: '[服务器爬取]' }
  var state = { running: false, stop: false, failed: [], folders: [] }

  function log(s) { try { console.log(CFG.tag + ' ' + s) } catch (e) {} }

  /* ---------------- 悬浮按钮 ---------------- */
  var btn = document.createElement('div')
  btn.id = '__fqBtn'
  btn.textContent = '服务器爬取'
  btn.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147482999;' +
    'font:12px/22px "Microsoft YaHei",sans-serif;color:#eee;background:#595959;' +
    'border:1px solid #2c2c2c;border-radius:5px;padding:0 10px;height:22px;' +
    'box-shadow:2px 2px 2px rgba(0,0,0,.4);cursor:pointer;user-select:none;'
  btn.onmouseenter = function () { btn.style.background = '#707070' }
  btn.onmouseleave = function () { btn.style.background = '#595959' }

  /* ---------------- 面板 ---------------- */
  var box = document.createElement('div')
  box.id = '__fqCloudBox'
  box.style.cssText = 'position:fixed;right:14px;bottom:46px;width:360px;z-index:2147483000;' +
    'font:12px/1.7 "Microsoft YaHei",sans-serif;color:#eee;background:#595959;' +
    'border:1px solid #2c2c2c;border-radius:5px;box-shadow:2px 2px 2px rgba(0,0,0,.4);display:none;'
  box.innerHTML =
    '<div style="height:28px;line-height:28px;background:#4d4d4d;padding:0 8px;border-bottom:1px solid #2c2c2c;border-radius:4px 4px 0 0;">' +
    '<span>服务器爬取 · 导出账号内曲谱</span><span id="__fqClose" style="float:right;cursor:pointer;padding:0 4px;">✕</span></div>' +
    '<div style="padding:8px 10px 10px;">' +
    '<div id="__fqStat" style="margin-bottom:6px;color:#ddd;">就绪。将把当前账号内的全部曲谱读成一个数据文件。</div>' +
    '<div style="height:6px;background:#3a3a3a;border-radius:3px;overflow:hidden;margin-bottom:8px;">' +
    '<div id="__fqBar" style="height:100%;width:0;background:#ff9c00;transition:width .2s;"></div></div>' +
    '<div style="text-align:right;">' +
    '<input type="button" id="__fqCopy" value="复制 JSON" disabled style="margin-right:6px;font:12px Microsoft YaHei,sans-serif;padding:2px 10px;border:1px solid #999;background:#f2f2f2;color:#222;cursor:pointer;">' +
    '<input type="button" id="__fqRun" value="开始导出" style="margin-right:6px;font:12px Microsoft YaHei,sans-serif;padding:2px 10px;border:1px solid #999;background:#f2f2f2;color:#222;cursor:pointer;">' +
    '<input type="button" id="__fqStop" value="停止" disabled style="font:12px Microsoft YaHei,sans-serif;padding:2px 10px;border:1px solid #999;background:#f2f2f2;color:#222;cursor:pointer;">' +
    '</div></div>'

  var $stat, $bar, $run, $stop, $copy
  function bindPanel() {
    $stat = box.querySelector('#__fqStat')
    $bar = box.querySelector('#__fqBar')
    $run = box.querySelector('#__fqRun')
    $stop = box.querySelector('#__fqStop')
    $copy = box.querySelector('#__fqCopy')
    box.querySelector('#__fqClose').onclick = function () { box.style.display = 'none' }
    $run.onclick = function () { run() }
    $stop.onclick = function () { state.stop = true; setStat('正在停止…') }
    $copy.onclick = function () {
      if (!window.__FQ_LAST_JSON) return
      var ok = copyText(window.__FQ_LAST_JSON)
      $copy.value = ok ? '已复制' : '复制失败'
      setTimeout(function () { $copy.value = '复制 JSON' }, 1500)
    }
  }
  function setStat(t) { if ($stat) $stat.innerHTML = t }
  function setBar(p) { if ($bar) $bar.style.width = Math.max(0, Math.min(100, p * 100)) + '%' }

  function showPanel() {
    box.style.display = 'block'
    box.style.zIndex = '2147483000'
  }

  /* ---------------- 逻辑 ---------------- */
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  function isLoginError(t) { return /未登录|登录已超时|请重新登录/.test(t) }

  function parseList(html) {
    var out = []
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html')
      var nodes = doc.querySelectorAll('[data-id]')
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i]
        var id = el.getAttribute('data-id')
        if (!id) { var m = (el.id || '').match(/(\d+)$/); id = m ? m[1] : '' }
        if (!id) continue
        var nameEl = el.querySelector('.name')
        var name = (nameEl ? nameEl.textContent : el.textContent) || ''
        name = name.replace(/\s+/g, ' ').trim()
        out.push({ id: String(id), name: name })
      }
    } catch (e) { log('解析列表失败: ' + e.message) }
    return out
  }

  async function api(path) {
    var r = await fetch(location.origin + path, {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    })
    var t = await r.text()
    if (isLoginError(t)) throw new Error('LOGIN')
    return t
  }

  async function getFile(id) {
    var t = await api('/zhipu-getFile?id=' + encodeURIComponent(id))
    var data
    try { data = JSON.parse(t) } catch (e) { throw new Error('返回不是 JSON: ' + t.slice(0, 80)) }
    if (!data || typeof data !== 'object') throw new Error('返回格式异常')
    return {
      name: data.name || ('文件' + id),
      code: String(data.code == null ? '' : data.code).replace(/&hh&/g, '\n'),
      customCode: data.custom_code || '',
      pageConfig: data.page_config || ''
    }
  }

  function downloadText(text, filename) {
    var blob = new Blob([text], { type: 'application/json;charset=utf-8' })
    var url = URL.createObjectURL(blob)
    var a = document.createElement('a')
    a.href = url
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a) }, 4000)
  }

  function copyText(text) {
    var ta = document.createElement('textarea')
    ta.value = text
    ta.style.cssText = 'position:fixed;left:-9999px;top:0'
    document.body.appendChild(ta)
    ta.select()
    var ok = false
    try { ok = document.execCommand('copy') } catch (e) { ok = false }
    document.body.removeChild(ta)
    return ok
  }

  async function run() {
    if (state.running) return
    state.running = true
    state.stop = false
    state.failed = []
    $run.disabled = true
    $stop.disabled = false

    try {
      setStat('正在读取文件夹列表…')
      var folderHtml = await api('/Zhipu-folderList')
      state.folders = parseList(folderHtml)

      var fids = [{ id: '0', name: '根目录' }]
      for (var i = 0; i < state.folders.length; i++) {
        if (state.folders[i].id !== '0') fids.push(state.folders[i])
      }

      var jobs = []
      for (var f = 0; f < fids.length; f++) {
        setStat('正在读取「' + fids[f].name + '」的曲谱列表…')
        var html = await api('/Zhipu-fileList?fid=' + encodeURIComponent(fids[f].id))
        var list = parseList(html)
        for (var g = 0; g < list.length; g++) jobs.push({ id: list[g].id, name: list[g].name, folder: fids[f] })
        await sleep(400)
        if (state.stop) break
      }

      if (!jobs.length) { setStat('没有找到任何曲谱。可能未登录，或账号内确实为空。'); finish(); return }

      setStat('共 ' + jobs.length + ' 份，开始逐份读取…')
      var items = []
      var fail = 0

      for (var n = 0; n < jobs.length; n++) {
        if (state.stop) break
        var job = jobs[n]
        setBar(n / jobs.length)
        setStat('(' + (n + 1) + '/' + jobs.length + ') ' + job.name)
        var got = null, err = null
        for (var tryi = 0; tryi < 2; tryi++) {
          try { got = await getFile(job.id); break } catch (e) {
            err = e
            if (e.message === 'LOGIN') break
            await sleep(900)
          }
        }
        if (!got) {
          fail++
          state.failed.push({
            id: job.id, name: job.name, folder: job.folder.name,
            why: err && err.message === 'LOGIN' ? '登录已失效' : (err && err.message)
          })
          if (err && err.message === 'LOGIN') { setStat('登录已失效，请重新登录后再试。'); break }
          await sleep(CFG.delay)
          continue
        }
        items.push({
          folder: job.folder.name,
          name: got.name,
          id: job.id,
          code: got.code,
          custom_code: got.customCode,
          page_config: got.pageConfig
        })
        await sleep(CFG.delay)
      }

      setBar(1)
      if (!items.length) { setStat('没有读取到任何曲谱。'); finish(); return }

      var payload = {
        app: 'fanqie-local-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        total: items.length,
        failed: state.failed.length,
        items: items,
        errors: state.failed
      }
      var json = JSON.stringify(payload)
      downloadText(json, '服务器爬取.json')
      window.__FQ_LAST_JSON = json
      if ($copy) $copy.disabled = false

      setStat('完成：' + items.length + ' 份' + (fail ? '，失败 ' + fail + ' 份' : '') +
        '。<br>已下载 <b>服务器爬取.json</b>，把它拖进本地版番茄制谱即可。')
      log('完成 ' + items.length + ' 份，失败 ' + fail)
    } catch (e) {
      if (e.message === 'LOGIN') setStat('未登录或登录已过期，请先在本页登录番茄简谱。')
      else setStat('出错：' + e.message)
      log('错误 ' + e.message)
    }
    finish()
  }

  function finish() {
    state.running = false
    if ($run) $run.disabled = false
    if ($stop) $stop.disabled = true
  }

  /* ---------------- 挂载 ---------------- */
  function mount() {
    if (!document.body) { setTimeout(mount, 120); return }
    if (document.getElementById('__fqBtn')) return
    document.body.appendChild(btn)
    document.body.appendChild(box)
    bindPanel()

    btn.onclick = function () {
      if (box.style.display === 'block') box.style.display = 'none'
      else showPanel()
    }

    try {
      chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
        if (msg && msg.type === 'fq-show') showPanel()
        if (msg && msg.type === 'fq-fetch') {
          fetch(msg.path, {
            method: msg.method || 'GET',
            credentials: 'include',
            cache: 'no-store',
            headers: Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, msg.headers || {}),
            body: msg.body || undefined
          })
            .then(function (r) {
              return r.text().then(function (t) {
                sendResponse({ ok: true, text: t, status: r.status })
              })
            })
            .catch(function (e) {
              sendResponse({ ok: false, err: String((e && e.message) || e) })
            })
          return true
        }
      })
    } catch (e) {}

    log('插件已就绪')
  }

  mount()

  window.__FQ_PLUGIN = { show: showPanel, run: run, config: CFG }
})();