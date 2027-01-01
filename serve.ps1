# Preview the site on this computer: right-click > Run with PowerShell, or
#   powershell -ExecutionPolicy Bypass -File serve.ps1
# Then open http://localhost:8080 . Press Ctrl+C to stop. Only this computer can reach it.
param([int]$Port = 8080)
$root = (Resolve-Path $PSScriptRoot).Path.TrimEnd('\') + '\'
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.webp'='image/webp'; '.avif'='image/avif'; '.jpg'='image/jpeg'; '.png'='image/png'; '.mp4'='video/mp4'; '.vtt'='text/vtt; charset=utf-8'; '.woff2'='font/woff2'; '.txt'='text/plain; charset=utf-8'; '.xml'='application/xml' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/"); $listener.Start()
Write-Host "Kavanamaali site: http://localhost:$Port  (Ctrl+C to stop)"
$work = {
  param($listener, $root, $types)
  while ($listener.IsListening) {
    try { $ctx = $listener.GetContext() } catch { break }
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/').Replace('/', '\')
      $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $rel))
      if ($file.EndsWith('\')) { $file += 'index.html' }
      # Serve only the site itself, never the raw Instagram export or hidden folders.
      $private = $file.Substring([Math]::Min($root.Length, $file.Length)) -match '^(instagram-|tools\\)|(^|\\)\.'
      if ($private -or -not $file.StartsWith($root) -or -not [IO.File]::Exists($file)) { $res.StatusCode = 404; $file = $root + '404.html' }
      $res.ContentType = $types[[IO.Path]::GetExtension($file).ToLower()]; $res.Headers['Accept-Ranges'] = 'bytes'; $res.Headers['Cache-Control'] = 'no-cache'
      $fs = New-Object IO.FileStream($file, 'Open', 'Read', 'ReadWrite'); $from = 0; $to = $fs.Length - 1
      if ($res.StatusCode -ne 404 -and $ctx.Request.Headers['Range'] -match 'bytes=(\d*)-(\d*)') {
        if ($matches[1]) { $from = [long]$matches[1]; if ($matches[2]) { $to = [Math]::Min([long]$matches[2], $to) } } else { $from = [Math]::Max(0, $fs.Length - [long]$matches[2]) }
        $res.StatusCode = 206; $res.Headers['Content-Range'] = "bytes $from-$to/$($fs.Length)"
      }
      $left = $to - $from + 1; $res.ContentLength64 = $left; [void]$fs.Seek($from, 'Begin'); $buf = New-Object byte[] 131072
      if ($ctx.Request.HttpMethod -ne 'HEAD') { while ($left -gt 0 -and ($n = $fs.Read($buf, 0, [Math]::Min($buf.Length, $left))) -gt 0) { $res.OutputStream.Write($buf, 0, $n); $left -= $n } }
    } catch {} finally { if ($fs) { $fs.Dispose(); $fs = $null }; try { $res.Close() } catch {} }
  }
}
$pool = [RunspaceFactory]::CreateRunspacePool(1, 12); $pool.Open()
$jobs = 1..12 | ForEach-Object { $p = [PowerShell]::Create(); $p.RunspacePool = $pool; [void]$p.AddScript($work).AddArgument($listener).AddArgument($root).AddArgument($types); [void]$p.BeginInvoke(); $p }
try { while ($true) { Start-Sleep -Milliseconds 300 } } finally { $listener.Stop(); $jobs | ForEach-Object { $_.Dispose() }; $pool.Dispose() }
