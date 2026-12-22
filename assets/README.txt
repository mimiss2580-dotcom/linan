《林岸》微型原型素材放入说明（均可选，未放入时自动启用程序回退）：

1. assets/bg/
   - room_relics.png  （或 .jpg / .webp）：晚棉整理遗物的旧屋桌面背景（建议 1920x1080）

2. assets/char/
   - mian_idle.webm   ：林晚棉半身透明循环动态立绘（VP9 Alpha 透明通道，优先加载）
   - mian_idle.png    ：林晚棉半身静态立绘（.webm 不可用或缺失时自动回退）
   ※ 设定提醒（红线第 6 条）：林晚棉必须穿长袖。

3. assets/props/
   - logbook_paper.png ：可选的纸张纹理底图（缺失时使用内置旧纸纹理）

4. assets/audio/
   - fall_distant.mp3  ：有距离感的坠楼声（风、闷响、远处喊声与警笛；缺失时启用 Web Audio 极简回退）
   - page_turn.mp3     ：翻页轻响（可选）
   - box_close.mp3     ：本子合上放回纸箱的轻响（可选）
   ※ 本场不加背景音乐。
