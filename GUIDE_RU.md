# Очень подробный гайд по Firebase для Veylo

## Что внутри архива

В корне:
- firebase.json
- .firebaserc.example
- firestore.rules
- firestore.indexes.json
- storage.rules
- README.md
- 01_SETUP.txt
- public/

Внутри public:
- index.html
- styles.css
- app.js
- firebase-config.js  ← сюда вставляешь свой config

## Честно о Firebase на март 2026

Firebase Hosting и Auth подходят для такого сайта. Firestore даёт realtime через `onSnapshot()`. Cloud Shell позволяет деплоить прямо из браузера, а Firebase CLI там уже есть. citeturn1search3turn1search7turn1search0

Но есть важный нюанс: начиная с **3 февраля 2026**, чтобы пользоваться **Firebase Storage**, проект должен быть на **Blaze**. Это касается загрузок аватарок, фото, GIF и прочих файлов. На Spark можно оставить Hosting/Auth/Firestore, но не нормальное медиа-хранилище в Storage. citeturn0search5turn0search2

## Шаг 1. Создай проект Firebase

1. Открой Firebase Console.
2. Нажми **Create a project**.
3. Назови проект, например `veylo-chat`.
4. Можешь отключить Google Analytics, если не нужен.
5. Дождись создания проекта.

## Шаг 2. Добавь Web App

1. Внутри проекта нажми значок `</>`.
2. Назови приложение, например `veylo-web`.
3. Зарегистрируй приложение.
4. Firebase покажет объект `firebaseConfig`.
5. Скопируй значения.

## Шаг 3. Включи Email/Password Auth

1. Firebase Console → **Authentication**.
2. Нажми **Get started**.
3. Во вкладке **Sign-in method** включи **Email/Password**. Это стандартный сценарий для веба в Firebase Auth. citeturn0search4turn0search1

## Шаг 4. Создай Firestore

1. Firebase Console → **Firestore Database**.
2. Нажми **Create database**.
3. Выбери **Production mode**.
4. Выбери регион поближе к тебе.

## Шаг 5. Если нужны аватарки/обои/GIF

1. Firebase Console → **Storage**.
2. Создай bucket.
3. Имей в виду: для Storage после 03.02.2026 нужен Blaze. citeturn0search5turn0search16

## Шаг 6. Распакуй архив

После распаковки у тебя должна быть такая структура:

```text
firebase_veylo_project
├─ firebase.json
├─ firestore.rules
├─ firestore.indexes.json
├─ storage.rules
├─ README.md
├─ 01_SETUP.txt
├─ .firebaserc.example
└─ public
   ├─ index.html
   ├─ styles.css
   ├─ app.js
   └─ firebase-config.js
```

## Шаг 7. Заполни `public/firebase-config.js`

Открой файл `public/firebase-config.js` и вставь свои значения из Firebase Console.

Пример:

```js
export const firebaseConfig = {
  apiKey: '... ',
  authDomain: '...firebaseapp.com',
  projectId: '...',
  storageBucket: '...firebasestorage.app',
  messagingSenderId: '...',
  appId: '...'
};
```

## Шаг 8. Как задеплоить без Node на твоём ПК

Firebase docs прямо пишут, что **Cloud Shell** — это браузерная, уже авторизованная среда, и в ней удобно быстро запускать Firebase CLI. citeturn1search7turn1search0

### Как это сделать:

1. Открой **Cloud Shell** в браузере.
2. Загрузи туда папку проекта.
3. В терминале Cloud Shell выполни:

```bash
firebase login
firebase projects:list
```

4. Скопируй `.firebaserc.example` в `.firebaserc` и вставь свой `projectId`.
5. Потом выполни:

```bash
firebase use --add
firebase deploy
```

Firebase Hosting после деплоя даст ссылку вида:

```text
https://PROJECT_ID.web.app
```

Firebase Hosting предназначен как раз для веб-приложений и статических сайтов, которые деплоятся через CLI. citeturn1search3turn1search17

## Шаг 9. Что уже умеет эта сборка

- регистрация и вход через Firebase Auth
- поиск пользователей по `username`
- создание личного чата при клике на пользователя из поиска
- сообщения в реальном времени через Firestore snapshots
- открытие профиля по клику на аватарку/имя в шапке чата
- сохранение темы и ссылок на медиа в профиле пользователя

## Структура данных

### users/{uid}
- `username`
- `usernameSearch`
- `nickname`
- `avatarUrl`
- `profileBgUrl`
- `theme`
- `chatListBgUrl`
- `chatWallpaperUrl`

### usernames/{username}
- `uid`
- `nickname`

### directChats/{uid1__uid2}
- `members`
- `lastMessageText`
- `lastMessageAt`

### directChats/{chatId}/messages/{messageId}
- `text`
- `senderUid`
- `createdAt`

## Если хочешь встроить именно свой старый HTML

Технически можно заменить `public/index.html` своим большим HTML и потом перенести нужные вызовы из `app.js` в твои кнопки/модалки. Но для стабильного Firebase-варианта я сделал чистую базу, чтобы не тащить старые локальные гонки из single-file версии.
