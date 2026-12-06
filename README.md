# יער

יער תלת־ממדי בשחור־לבן של קישורים ורפרנסים. כל אחד שותל כרטיס (שם, קישור או קובץ, כמה מילים), והתאריך נכנס לבד.

הרצה: לחיצה כפולה על `לפתוח את היער.command`. או בטרמינל: `python3 serve.py 8801` ואז http://localhost:8801 (השרת עונה רק מהמחשב הזה).

- `js/world.js` העולם. `js/cards.js` הכרטיסים. `js/ui.js` הממשק. `js/main.js` תנועה ומצלמה.
- `js/store.js` המקום היחיד שיודע איפה נשמרים הכרטיסים (list / add / remove). כרגע: `serve.py` ← `data/items.json`, `data/files/`.
- `js/params.js` כל הערכים לכוונון. `?debug` מציג כפתורי +/−, והכתובת מתעדכנת.
- v3 (2026-12-03): שחור־לבן, בלי שבילים, מפה וכותרת. בחירה ברשימה נושאת אותך אל הכרטיס. v4: סולם אחד של כחול־ירוק אפרפר (`tone=0` מחזיר שחור־לבן; עותק ב־`versions/v3-bw`). v5: דשא, אבנים, עננים, ציפורים (`birds` = שניות בין להקות), פרפרי פיקסלים (`butterflies`). הגרסה הצבעונית: `versions/v2-color`.
- מאגר: `supabase/schema.sql` (טבלה, הרשאות, קבצים), `supabase/functions/preview` (כותרת ותמונה מקישור). ממלאים כתובת ומפתח ציבורי ב־`js/config.js`; כל עוד הוא ריק, עובד השרת המקומי.
- חיפוש ברשימה: הכול / שם / נושא (`js/ui.js`).

- `life` (1) – חיוּת: בהירות, רוויה, תכלת בשמיים ונקודות צבע בעצים. `flowers` (1) – כמות הפרחים. 0 בשניהם = המצב הקודם (versions/v8-search).

- המאגר: פרויקט Supabase בשם link-forest (hdxpcjjfsmwqodsdswgx, פרנקפורט, חינם). הכתובת והמפתח הציבורי ב-`js/config.js`; לרוקן אותם = חזרה למאגר המקומי. גיבוי הכרטיסים המקומיים: `versions/v9-local-db/items.json`.

- מחשבות: שדה `thoughts` (עד 600 תווים) – פתק צהוב מעל הכרטיס. קבצים: עד 10 מ״ב, בלי סרטונים (נאכף גם במאגר).
- סלעים ובולדר: `js/rock.js` – `ROCK` מיקום הבולדר, `CUTS` צורתו (הראשון הוא השיפוע הנוח לטיפוס).
- קרפדה (נייר מקופל; מקש F או הקשה כפולה על המסך מזמנים אחת): `js/toad.js`, `toad` (150) – שניות בממוצע בין הופעות.
- מקפצות: `js/tramp.js` (מיקומים ב-`SPOTS`). `jump` (28, היה 14) גובה, `jumptime` (1.6, היה 1.25) שניות לכל כיוון, `tilt` (0.76) הטיית המבט למטה. הנחיתה: מול כרטיס אקראי שרחוק יותר מ־15 מ׳ מהמקפצה (`startLeap` ב-`js/main.js`).
- ריחוף: `lift` (1.8) גובה במטרים, 0 = בלי; `rise` (1.5) מהירות העלייה; `fall` (2) מהירות הירידה. עולים רק בריצה או במעבר לכרטיס. בטלפון: דחיפה מלאה קדימה כ-1.6 שניות הופכת לריצה.

- נקודות שחורות בצדי הכרטיס: ימין = הבא, שמאל = הקודם, במסלול סגור לפי קרבה (`tour` ב-`js/cards.js`).
- עריכה: נקודה אדומה קטנה בפינה הימנית העליונה של כרטיס שהדפדפן הזה הוסיף. קישור המנהל (קובץ מקומי, לא במאגר) מאפשר לערוך ולמחוק הכול; הגיבוב שלו ב-`private.owner_keys`.

## Shared cards (2026-12-04)
The forest and the sea (link-sea) show the same cards from this Supabase project. Anyone with the link may add, edit and delete. Every deleted card is kept in `private.trash` and every edit keeps the old card in `private.edits` (restore from the dashboard). Limits per 10 minutes: 40 new cards, 60 edits, 15 deletes. The sea keeps its own positions in `sea_x`/`sea_y`. See `supabase/open-editing.sql`.
- אגמים: הולכים על המים בגובה רגיל, בלי לרדת (עד גרסה 56 נקודת המבט ירדה עד קו המים כשנכנסים; `wade` ב-`js/main.js`). ליד כרטיס שצף על אגם (בתוך 6.5 מ׳) עומדים על המים בגובה רגיל. כרטיס שמיקומו באגם צף מעל המים.

## Switch to the sea (2026-12-04)
A bottom-left button (the same size and alignment as +) with a hand-drawn waves icon. It goes to https://lukori.github.io/link-sea/. The sea has a matching button with a trees icon. The cards are shared, and each site keeps its own layout.
- מגע: כמו שתי אצבעות בטראקפד. החלקה באצבע אחת בכל מקום: למעלה דוחפת קדימה (ונעצרת לאט), למטה אחורה, לצדדים מסובבת. אצבע שנייה גוררת את המבט. נגיעה קצרה בכרטיס פותחת אותו.
- מתחת למים: עומדים בלי לזוז בתוך אגם `dive` (1, היה 2, ולפני כן 4) שניות ושוקעים ישר מגובה העיניים אל מתחת למים. דגים, אצות ובועות (`js/under.js`). הדגים low-poly: גוף בפאות, זנב מפוצל, סנפיר גב, סנפירי צד ובטן, עיניים לבנות עם אישון, צבע גוף וצבע סנפירים לכל דג, לחלק פסים לבנים (כמו דג ליצן), והגוף מתכופף בשחייה. (עד גרסה 57 היו דגים סכמטיים מקופלים; גיבוי ב-`versions/under-v57.js`.) ממשיכים ללכת מתחת למים, וכשהמים רדודים (פחות מ־55 ס״מ) עולים.
