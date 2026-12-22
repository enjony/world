// Inlined after the markup, before the deferred module runs. A failed module
// graph cannot run its own error handler, even if the HTML loaded correctly.
{
  const entry = document.querySelector('script[type="module"][src]');
  entry.addEventListener("error", () => {
    const status = document.querySelector("#startup, #status");
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.textContent = "刷新";
    refresh.onclick = () => location.reload();
    status.replaceChildren("校园加载失败 ", refresh);
  });
}
