# Pocket Companions · 灯下小屋

在 Orca 侧栏里打开一间小屋。小白龙和猫娘会沿着地板散步，偶尔碰头、打闹，也会在同伴卧床时走到床边摸摸头。

A dragon and a catgirl share a lantern-lit room in your Orca sidebar. They wander, play and look after each other while you work.

![等待回应、完工庆祝和床边探望 · Waiting, celebrating and visiting a friend](preview/scenes.png)

## v1.1.0

- 助手需要你回应时，伙伴会举起感叹号。任务完成时，她会跳起来撒彩纸。手动休息优先。
- 跟随当前工作区。切换项目后立即重新同步，打开旧项目时不会补播历史庆祝。
- 隐藏面板时暂停渲染和轮询。精简原版动作图集，保留所有实际播放的帧。
- 新增 `workspace:read` 权限。升级时请在 Orca 的插件设置中检查权限并确认更新。

Pets raise a sign for input and celebrate when an active task finishes. They follow workspace switches immediately. Hidden panels stop rendering and polling. Built-in animation sheets are smaller, with the same visible pixels. Review the new `workspace:read` permission in Orca to complete the update.

## 安装 · Install

[Orca 插件库 / Directory](https://orca.dev/plugins/Liuleogangping/pocket-companions) · [GitHub Release](https://github.com/Liuleogangping/pocket-companions/releases/tag/v1.1.0)

在 Orca 1.4.291 或更高版本中开启插件。可以从社区插件库安装，也可以在终端运行下面的命令。确认发布者为 **Liuleogangping**，审核助手状态和工作区读取权限后，打开侧栏的 **Pocket Companions**。

Enable plugins in Orca 1.4.291 or later. Use the community directory or run the command below. Review the publisher and both read permissions, then open Pocket Companions in the sidebar.

```sh
orca plugin install Liuleogangping/pocket-companions@v1.1.0
```

## 从压缩包安装

1. 使用 Orca 桌面版 1.4.291 或更高版本。解压发行包，找到直接包含 `orca-plugin.json` 的文件夹。
2. 打开 Orca 设置 → 插件 → 右上角「…」→ 开发文件夹，选择这个文件夹。保留文件夹原位。如果只想安装一个固定版本，也可以用 Orca CLI 的 `orca plugin install <目录>`，按提示审核权限。
3. 核对面板名称和两项读取权限，确认后从侧栏打开 **Pocket Companions**。首次打开会加载本地图片。设置里可切换中文和英文。
4. 通过开发文件夹加载时，可在同一菜单移除。通过插件安装时，从已安装插件中卸载。它独立于任何桌面浮层程序。

## 玩法

- **散步**　点头像选中伙伴，再点地面。直接点地面会叫离目标较近的空闲伙伴过去。按住角色可把她拎到另一处。
- **视角**　拖动房间空白处、滚动鼠标或按左右方向键。粉色和蓝色位置点分别代表小白龙和猫娘。镜头不跟随角色，按「召回」可让空闲角色回到画面内。
- **工作**　默认跟随当前工作区的 Codex 和 Antigravity。设置中可以换绑助手、跟随任意助手，或取消绑定。工作时会思考，需要输入时会举牌。完成提示依赖 Orca 的状态变化。收到失败、取消等明确结果时不庆祝。没有会话标识时按同类助手数量和状态判断，可能无法区分同时结束的多项任务。
- **休息**　点击「休息」模拟体力耗尽。伙伴会停止打闹，另一只可前去探望。点「恢复」起床。关闭自动互动后可手动触发探望。睡眠计时只依据面板内活动。当前版本不会读取账户余额、用量文件或全局键鼠输入。
- **换装**　默认角色可用全部联动。可选本地 PNG 或 WebP 皮肤，要求 1536 × 2288、8 列 11 行、单帧 192 × 208，动作行顺序同原始 Dot 表。自定义角色用闭眼帧休息，两人专属打闹替换为挥手，避免显示别的角色。房间支持 PNG、JPEG 和 WebP，推荐 848 × 313。单张不超过 12 MiB，背景不超过 1600 万像素。恢复默认设置会清除自选图片。
- **面板生命周期**　切走或关闭面板时 Orca 可能销毁页面。再次打开会恢复设置、视角、手动休息状态和自选图片，动画重新开始。

## 权限和隐私

通过 `agent:read` 读取助手状态。通过 `workspace:read` 监听 `workspace.changed`。Orca 的授权范围包括工作区名称、路径、分支和终端信息。插件只取事件中的工作区标识来判断切换。助手类型、状态和用于区分任务的标识只在内存中使用，不保存对话、标题或工作区路径。无法使用接口时保留本地玩法。图片和偏好使用面板自己的 IndexedDB 和 localStorage。无远程请求、无外部程序、无原生模块。

## English

Open a lantern-lit room in the Orca sidebar. Extract the release, add the folder containing `orca-plugin.json` under Settings → Plugins → … → Development folders, review the agent permission, then open Pocket Companions. Requires desktop Orca 1.4.291 or later.

Tap a portrait and the floor to send a pet across the room. Drag a pet to move her, or pan the room using its background, wheel, slider or arrow keys. Use **Rest** for manual bedside care. Inactivity means inactivity inside the panel. Agent activity comes from the current workspace through `agent:read`. The `workspace:read` capability includes workspace and terminal metadata. The plugin uses the workspace ID from `workspace.changed` to reset its in-memory state. Completion tracking relies on Orca status reports and falls back to counts per agent type when IDs are missing. Explicit failure and cancellation outcomes suppress celebrations. Account quotas are not accessed. When the host is unavailable, the room works offline.

Choose your own 8 × 11 Dot-compatible atlas (1536 × 2288 PNG/WebP) and room image in settings. Custom pets use simplified rest and wave animations. Images and settings stay in this plugin’s local browser storage.

## Developer notes

No bundling or build step. The manifest, panel and assets are self-contained. Run `orca plugin validate .` and `orca plugin inspect .` at the repository root.

## 使用许可 · License

插件免费安装和使用。素材的单独提取和再分发请参阅 [LICENSE](LICENSE)。

Free to install and use. See [LICENSE](LICENSE) for artwork terms.
