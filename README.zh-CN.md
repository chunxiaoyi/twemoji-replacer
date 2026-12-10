[English](README.md) | **简体中文**

# Twemoji Replacer

把网页上的 emoji 换成 Twemoji（jdecked 维护版 v17.0.3）的 Chrome MV3 扩展。

## 安装

1. 从 [Releases](https://github.com/chunxiaoyi/twemoji-replacer/releases) 下载 `twemoji-replacer-v*.zip`，解压到一个固定位置（之后别挪，挪了要重新加载）
2. 打开 `chrome://extensions`，打开右上角「开发者模式」
3. 点「加载已解压的扩展程序」，选解压出来的文件夹

## 功能

- 4009 个 SVG 全部打包在本地，不走 CDN，离线可用
- 用 MutationObserver 监听 DOM 变化，无限滚动、SPA 切页、聊天消息里新出现的 emoji 都会被替换
- 输入框、textarea、contenteditable 编辑器一律不碰，打字不受影响
- 原文本节点保留在原位作为锚点（内容清空），而不是被整个换掉。React、Vue 之类的框架更新或删除它时不会报错，旧的图片会自动清理
- 处理 open shadow root
- 默认按文字显示的字符（© ™ ☺︎ 等）不替换
- 点工具栏图标可以在当前站点停用或启用（按域名记录，跟随 Chrome 账号同步），停用时角标显示 OFF
- 给元素加 `data-twemoji-skip` 属性可以排除整个子树

## 已知限制

- 网页标题、`<select>` 下拉选项、浏览器自身界面里的 emoji 换不了（这些不在 DOM 文本里）
- 元素插入页面之后才挂上的 shadow root 可能漏掉
- 页面脚本读取 `textContent` 时拿不到被换掉的 emoji（图片的 alt 不算在 textContent 里）
- 资源列在 `web_accessible_resources` 里，网站理论上可以探测到你装了这个扩展

## 更新 Twemoji

```sh
./update-assets.sh 17.0.3   # 换成新的版本号
```

脚本需要 git 和 npm，会从 jdecked/twemoji 拉对应 tag 的 SVG，再从 npm 拉同版本的 `@twemoji/api`。两边版本号要一致，不然正则和素材对不上。

## 许可

- Twemoji 图形：Copyright Twitter, Inc and other contributors，[CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- twemoji.min.js：MIT
- 其余代码：[MIT](LICENSE)
