# Публикация на itch.io

Всё для страницы игры на itch.io: архив, настройки, текст, обложка и скриншоты.

## 1. Архив

```bash
tools/build-itch.sh
```

Получится `dist/paragraf-itch.zip` (~16 МБ, 55 файлов). `index.html` лежит в корне архива, все пути относительные, интернет игре не нужен. Лимиты itch.io для HTML5 (до 1000 файлов, до 500 МБ) соблюдены. Скрипт это проверяет.

## 2. Создание проекта

На itch.io: **Upload new project**.

| Поле | Что указать |
| --- | --- |
| Title | Параграф. Подземелье законов |
| Project URL | `paragraf` (или любое свободное) |
| Short description | Пиксельная головоломка: шесть законов физики, которые открываешь сам |
| Classification | Games |
| Kind of project | **HTML** |
| Release status | Released (или Prototype, если хотите подчеркнуть, что это джем) |
| Pricing | No payments или $0 or donate |
| Uploads | `paragraf-itch.zip`, галочка **This file will be played in the browser** |

## 3. Embed options

| Настройка | Значение |
| --- | --- |
| Viewport dimensions | **960 × 560** (ровно ×2,5 от поля игры 384 × 224) |
| Mobile friendly | ✓, Orientation: **Landscape** |
| Automatically start on page load | ✗ — пусть игрок нажмёт «Run game»: так сразу заработают звук и клавиатура |
| Fullscreen button | ✓ |
| Enable scrollbars | ✗ |

Проверено в iframe с другого домена, как на itch.io: клавиши работают после клика по игре, стрелки и пробел не прокручивают страницу itch, Tab открывает учебник, кнопка «Экран» разворачивает игру, настройки звука сохраняются.

## 4. Детали

- **Genre:** Puzzle
- **Tags:** `physics`, `educational`, `pixel-art`, `puzzle`, `short`, `singleplayer`, `2d`, `school`
- **Languages:** Russian
- **Inputs:** Keyboard, Mouse, Touchscreen
- **Average session:** About a half-hour (прохождение около 18 минут)
- **Cover image:** `itch/cover.png` (1260 × 1000, itch уменьшит до 630 × 500)
- **Screenshots:** `itch/screenshots/1-trenie.png` … `6-kosmodrom.png`

### AI generation disclosure

Это поле itch.io обязательное. Отвечайте честно, по каждому виду контента отдельно. Код игры написан с помощью ИИ (Claude), так что для **Code** ответ «да». Графика комнат нарисована этим же кодом. Откуда картинка титульного экрана (`game/assets/menu-background.webp`), знает тот, кто её добавил. Уточните у него до публикации. Музыка и звуки — из открытых библиотек (CC0 и CC BY 4.0, список ниже).

## 5. Текст страницы

Скопируйте в Description:

---

**Параграф. Подземелье законов** — короткая пиксельная головоломка для школьников. Учебник физики рассыпался: формулы исчезли, а комнаты подземелья сломались. Чтобы вернуть главу на место, закон нужно не выучить, а открыть самому — поставить опыт.

**Как устроена каждая комната**
1. Задача: что сломано и что нужно сделать.
2. Гипотеза: выбери, что произойдёт. Ошибаться можно.
3. Опыт: песок, гири, магнит, ток — всё настраивается руками.
4. Наблюдение: комната сразу показывает, что изменилось.
5. Объяснение: закон с твоими числами записывается в учебник.

**Семь комнат — шесть законов**
- Скользкий зал — трение
- Бездна — гравитация
- Мост над пропастью — рычаг
- Железный склад — магниты
- Тёмная мастерская — закон Ома
- Экзамен главы — всё вместе
- Бонус: Космодром — первая космическая скорость

**Управление**
- WASD / стрелки — идти, Пробел — прыжок (в Бездне)
- E — действие: взять, положить, включить, читать
- Z / X — меньше / больше (у какой ручки стоишь, ту и крутишь)
- R — запуск опыта / заново
- Tab — учебник
- Можно играть мышью (кликни на предмет — герой подойдёт сам) или на телефоне в горизонтальном положении.

**Режим жюри** на титульном экране открывает любую комнату сразу.

Прохождение — около 18 минут. Сделано для NIS GameJam, трек «Учебник, в который играют».

**Авторы ресурсов**
- Шрифты (SIL OFL 1.1): Pixeloid Sans — GGBotNet; Literata — The Literata Project Authors; Press Start 2P — CodeMan38.
- Музыка: Quantum Stone — zesona; Forget Me Not — Kistol; Magic Puzzle — MintoDog; Treasure Hunter — TAD; Exploration Theme — Cleyton Kauffman (все CC0, OpenGameArt).
- "Marty Gots a Plan" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/
- Звуки (CC0): Kenney, rubberduck, StarNinjas, Fantozzi, PagDev, JaggedStone.

Полный список — в файлах `CREDITS.md` внутри игры.

---

*English (short):* **Paragraph. Dungeon of Laws** is a short pixel puzzle game about school physics. Seven rooms, six laws — friction, gravity, the lever, magnets, Ohm's law and orbital speed — each discovered through your own experiment instead of a lecture. Russian language only. Controls: WASD/arrows, E — action, Z/X — less/more, R — run. ~18 minutes.

## 6. Перед публикацией

- Сначала сохраните проект как **Draft** и откройте страницу: проверьте, что игра запускается, звук идёт, клавиши работают.
- Если подаёте на джем, публикуйте проект и затем нажмите **Submit your project** на странице джема.
