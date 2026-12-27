《林岸》微型原型素材放入说明（均可选，未放入时自动启用程序回退）：

1. assets/bg/
   - town_map.png     ：2.5D 县城探索地图手绘底图（建议 1920x1080；缺失时自动启用占位底图）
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

5. assets/sprites/
   - granny.png / scooter.png / student.png / umbrella.png / cat.png / dog.png：地图动态 NPC 与小动物透明 PNG 素材
   - walk/student_0~3 + idle、granny_0~3 + idle、umbrella_0~3 + idle、cat_0~3 + idle、dog_0~3 + idle、scooter_0~3：全员 6 角色 4 帧序列图与待机图（共 29 张，脚底/车轮基线对齐）

