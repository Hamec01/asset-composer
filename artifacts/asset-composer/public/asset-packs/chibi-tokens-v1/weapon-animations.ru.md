# Собственное движение каждого оружия — 19 октября 2026

В каталоге 36 видов основного оружия. Каждому назначен отдельный канонический
атакующий клип. Траектории различаются и после нормализации времени: один
и тот же удар с другой длительностью не считается новым движением.

В конструкторе чиби выбор оружия автоматически запускает его удар.
Кнопка «Удар выбранным оружием» возвращает эту атаку после выбора другого
клипа. Смена анимации не меняет предметы, сохранённый явный выбор клипа
сохраняется. Привязка также записана в тегах предметов и weapon-animations.json.

Добавлен 21 новый удар: четыре базовых оружия, четыре фэнтезийных меча
и тринадцать фэнтезийных топоров. Существующие подходящие удары, включая
лук, копьё и шесть предметов предыдущей партии, переиспользованы по одному
на предмет. Старые клипы и пользовательские правки не заменялись.

| Предмет | Модуль | Собственное действие |
|---|---|---|
| Лук | weapons_0 | bow_attack |
| Копьё | weapons_1 | spear_attack |
| Меч | weapons_2 | iron_sword_attack_slash |
| Двуручный меч | weapons_3 | great_sword_attack_crash |
| Топор | weapons_4 | wood_axe_attack_chop |
| Булава | weapons_5 | mace_attack_smash |
| Короткий железный меч | swords_fantasy_0 | shortsword_attack_cut |
| Стальной длинный меч | swords_fantasy_1 | sword_attack_overhead |
| Двуручный тяжёлый меч | swords_fantasy_2 | heavy_sword_attack_hew |
| Сабля с золотой гардой | swords_fantasy_3 | sword_attack_diagonal |
| Серебряная рапира | swords_fantasy_4 | sword_attack_thrust |
| Широкий фальшион | swords_fantasy_5 | falchion_attack_draw |
| Катана с оплёткой | swords_fantasy_6 | sword_attack_rising |
| Рунический листовидный клинок | swords_fantasy_7 | runeblade_attack_reverse |
| Железная боевая секира | axes_fantasy_0 | iron_axe_attack_split |
| Бронзовый топор-полумесяц | axes_fantasy_1 | crescent_axe_attack_arc |
| Стальной топор с клевцом | axes_fantasy_2 | pick_axe_attack_pierce |
| Тяжёлая секира палача | axes_fantasy_5 | executioner_axe_attack_drop |
| Северный резной топор | axes_fantasy_6 | northern_axe_attack_backhand |
| Чернёная двойная секира | axes_fantasy_7 | black_axe_attack_cross |
| Древковый полэкс | axes_more_fantasy_1 | poleaxe_attack_drive |
| Золотая солнечная секира | axes_more_fantasy_2 | sun_axe_attack_lift |
| Серебряный лунный топор | axes_more_fantasy_3 | moon_axe_attack_sweep |
| Зазубренный топор орка | axes_more_fantasy_4 | orc_axe_attack_drag |
| Медный племенной топор | axes_more_fantasy_5 | tribal_axe_attack_snap |
| Бирюзовая руническая секира | axes_more_fantasy_6 | rune_axe_attack_feint |
| Королевская двуручная секира | axes_more_fantasy_7 | royal_axe_attack_turn |
| Алебарда | arsenal_halberd_0 | halberd_attack_hook |
| Моргенштерн | arsenal_morningstar_0 | morningstar_attack_crush |
| Цвайхендер | arsenal_zweihander_0 | zweihander_attack_sweep |
| Эсток | arsenal_estoc_0 | estoc_attack_lunge |
| Ятаган | arsenal_yatagan_0 | yatagan_attack_drawcut |
| Фламберг | arsenal_flamberge_0 | flamberge_attack_cross |
| Двуручный датский топор | axes_more_fantasy_0 | axe_attack_overhead |
| Двулезвийный топор гнома | axes_fantasy_3 | axe_attack_cleave |
| Боевой топор ворона | axes_fantasy_4 | axe_attack_hook |


Контрольные листы новых ударов и диагностические JSON находятся в combat-v2/.
Каждый новый удар имеет RIGHT/LEFT PNG и SVG, шесть фаз и кадры 192×192
с метаданными FPS/длительности/камеры. Риг остаётся чиби-токеном с головой
и корпусом без отдельных рук и ног. Игровая интеграция в этой партии не выполнялась.

Приёмка: просмотрены все 42 новых листа Rig Colors → Depth → Skeleton → Normal.
21 диагностический JSON без предупреждений. Покадровая проверка лица выполнена
для всех 36 привязок в обоих направлениях. 60 проверок в восьми наборах прошли;
typecheck и Vite build прошли. Каталог: 110 уникальных движений.
Обзор всех 36 атак: weapon-animations-preview.gif (RIGHT); статичный кадр — PNG.

Дополнительно прошли 18 проверок упакованного проекта, PNG/SVG и ссылок.
Лук и копьё переэкспортированы с экипировкой для общего обзора; просмотрены
ещё четыре контрольных листа, оба JSON без предупреждений. Два дополнительных
теста экспорта прошли.
