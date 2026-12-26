# 纸间笔记

仿华为笔记（HarmonyOS 版）功能与版式的网页笔记应用：一本笔记可以混排**文字页、手写页、思维导图页**三种页面，响应式布局（手机单栏抽屉 / 电脑三栏），本地自动保存，可选 Supabase 账号云同步。

> 说明：界面与交互组织方式参考华为笔记，应用名与图标为自创，未使用华为商标与官方素材。

## 功能

| 模块 | 功能 |
|---|---|
| 首页 | 搜索、排序（更新/创建/标题）、网格/列表视图、多选（批量置顶/归档/移动/删除） |
| 组织 | 自定义文件夹（颜色/改名/删除）、标签、置顶、归档、回收站（30 天）、提醒、笔记加密上锁 |
| 文字页 | 富文本（加粗/标题/颜色/高亮/列表/对齐/引用/分割线）、☑ 待办打勾、表格、图片、链接、纸张背景（横线/方格/点阵/护眼纸）、撤销重做（浏览器原生） |
| 手写页 | 多页手写本；钢笔（压感变宽）/圆珠笔/毛笔/铅笔/荧光笔；颜色、粗细；橡皮擦（整笔擦）；**套索**框选笔画/文字/图片后移动、复制、删除；插入文本与图片；直线/矩形/圆形；纸张模板（空白/横线/方格/点阵/康奈尔）；撤销/重做；导出 PNG；缩略图自动出现在笔记卡片上 |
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

- 手写转文字（接 OCR 服务或浏览器 SpeechRecognition 做录音转写）
- 录音附件与播放同步高亮
- 扫描文档（拍照 OCR 占位已在功能清单评估中，需后端）
- 图片改为 Supabase Storage 存储、实时多人协作、版本历史
