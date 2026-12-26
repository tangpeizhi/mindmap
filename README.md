# 纸间笔记

仿华为笔记（HarmonyOS 版）功能与版式的网页笔记应用：一本笔记可以混排**文字页、手写页、思维导图页**三种页面，响应式布局（手机单栏抽屉 / 电脑三栏），本地自动保存，可选 Supabase 账号云同步。

> 说明：界面与交互组织方式参考华为笔记，应用名与图标为自创，未使用华为商标与官方素材。

## 功能

| 模块 | 功能 |
|---|---|
| 首页 | 书架视图（书封+标题+日期，首格“＋新建笔记”，同步状态/提醒显示在日期行）、列表视图切换、搜索（右上角放大镜展开）、排序、多选（批量置顶/归档/移动/删除）；右上角菜单含新建笔记/新建文件夹/导入图片/导入 PDF/导入 hinote，双击“＋”快速新建 |
| 组织 | 自定义文件夹（颜色/改名/删除）、标签、置顶、归档、回收站（30 天）、提醒、笔记加密上锁 |
| 文字页 | 富文本（加粗/标题/颜色/高亮/列表/对齐/引用/分割线）、☑ 待办打勾、表格、图片、链接、纸张背景（横线/方格/点阵/护眼纸）、撤销重做（浏览器原生） |
| 手写页 | 多页手写本，单行横向滚动工具栏（撤销/重做、5 种笔（钢笔压感变宽）/橡皮擦/套索/文本框/图片/形状、颜色、粗细、页面缩放、手写转文字(OCR)、语音输入、纸张模板）；**套索**框选后移动/复制/删除；文本框字号与粗/斜/下划线；每页可换纸张模板与纸色；撤销/重做；导出 PNG；缩略图自动成为书封 |
| 新建模板选择器 | 仿华为笔记新建页：输入笔记名称、选封面（6 款自创书封）、纵向/横向、页面尺寸（手机 10:19/A4/A5/方形）、纸色（纯白/奶油/米黄/浅灰蓝/墨黑/自定义）、模板分类（基础：空白/宽窄横格/点阵/小中大格纹；书写：红边横线/四线格/田字格/康奈尔；计划：日计划/周计划/清单纸），手写/文字/思维导图三类笔记共用 |
| 导入 | 图片→手写页批注；PDF→pdf.js 渲染每页为一页手写纸（前 12 页，失败时存附件）；hinote/zip→解压读取 html/txt/md 正文；JSON→合并导入纸间备份 |
| 思维导图页 | 中心向右树形布局；点击文字直接编辑；增删子节点/同级节点；折叠展开分支；3 套配色主题；缩放与适应屏幕 |
| 导出 | 笔记导出 PDF（打印）、TXT、Markdown、手写页图片；全部数据 JSON 备份与导入 |
| 同步 | 本地优先（localStorage 自动保存）；填入 Supabase URL + anon key 并登录后，多设备云同步（见下） |
| 外观 | 浅色/深色/跟随系统，默认纸张与首页视图可设置 |

## 运行

纯静态站点，无构建步骤：

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000/mindmap.html
```

也可以直接双击 `mindmap.html`（需与本仓库其他文件在同一目录；在线预览方式更佳）。

### 文件结构

```
index.html          入口跳转到 mindmap.html
mindmap.html        页面结构（设置页、编辑区工具栏等）
style.css           全部样式（三栏布局、响应式、深色、纸纹、打印）
hand.js             手写引擎（矢量笔画、套索、多笔型、纸张模板）
app.js              状态/路由/文字页/思维导图/同步层
supabase/schema.sql Supabase 建表 SQL（notes 表 + RLS）
```

## 开启 Supabase 云同步

1. 在 Supabase 新建一个项目（或用已有项目），在 SQL Editor 里执行 `supabase/schema.sql` 全文。
2. 在项目设置中拿到 Project URL 与 anon key。
3. 打开应用右下角「设置 → 账号与云同步」，填入 URL 与 anon key 保存。
4. 用邮箱注册/登录（想要免邮箱确认登录，可在 Supabase Auth 设置里关闭邮箱确认）。
5. 登录后笔记自动双向同步：本地修改防抖推送，登录时拉取云端合并（按 `updatedAt` 较新的优先）。

未配置 Supabase 时，所有数据仅保存在本机浏览器，全部功能可用。

## 数据模型

```js
state = {
  folders: [{ id, name, color }],
  notes: [{
    id, title, folderId, tags: [], pinned, archived, deletedAt,
    locked, pin, reminderAt, createdAt, updatedAt,
    pages: [
      { type:"text", html, paper },
      { type:"hand", paper, strokes:[{pen,color,width,points:[[x,y,pressure]]}], items:[文本/图片/图形], thumb },
      { type:"mind", data:{id,text,children}, theme }
    ],
    activePageId
  }],
  settings: { theme, defaultPaper, viewMode, sort }
}
```

## 后续可迭代（二期）

- 录音附件与回放同步高亮（语音转文字已用浏览器 SpeechRecognition 实现；手写转文字用 Tesseract.js 本地 OCR，需能访问 jsdelivr CDN）
- 扫描文档（拍照后 OCR 建页，需后端或更轻量的端侧模型）
- 图片改为 Supabase Storage 存储、实时多人协作、版本历史
