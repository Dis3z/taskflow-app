<p align="center">
  <img src="./src/assets/logo.png" alt="TaskFlow Logo" width="120" />
</p>

<h1 align="center">TaskFlow</h1>

<p align="center">
  A collaborative project management app with real-time chat, kanban boards, and seamless third-party integrations.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-0.73-61DAFB?style=flat-square&logo=react" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-50-000020?style=flat-square&logo=expo" alt="Expo" />
  <img src="https://img.shields.io/badge/Firebase-10.7-FFCA28?style=flat-square&logo=firebase" alt="Firebase" />
  <img src="https://img.shields.io/badge/TypeScript-5.3-3178C6?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Socket.io-4.7-010101?style=flat-square&logo=socket.io" alt="Socket.io" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="License" />
</p>

<p align="center">
  <img src="https://img.shields.io/github/actions/workflow/status/nicolaslumbert/taskflow-app/ci.yml?style=flat-square&label=CI" alt="CI" />
  <img src="https://img.shields.io/codecov/c/github/nicolaslumbert/taskflow-app?style=flat-square" alt="Coverage" />
</p>

---

## Overview

**TaskFlow** is a cross-platform mobile application designed for teams that need a lightweight yet powerful project management tool. It combines kanban-style task tracking with real-time team communication, all backed by a robust Firebase infrastructure.

Built with performance and offline reliability in mind, TaskFlow works seamlessly even with intermittent connectivity, syncing changes automatically when the connection is restored.

## Features

- **Kanban Board** -- Drag-and-drop task management across customizable columns (To Do, In Progress, Done, and custom stages)
- **Real-Time Chat** -- Instant messaging per project channel with typing indicators and read receipts, powered by WebSocket
- **Slack Integration** -- Receive task updates and mentions directly in your Slack workspace
- **GitHub Integration** -- Link pull requests and commits to tasks; auto-update task status on merge
- **Push Notifications** -- Configurable alerts for assignments, mentions, due dates, and status changes
- **Offline Support** -- Full offline read/write with Firestore persistence and background sync queue
- **Role-Based Access** -- Owner, Admin, Member, and Viewer roles with granular permission controls
- **Activity Feed** -- Chronological log of all project activity with filters and search
- **File Attachments** -- Upload images, documents, and files directly to tasks via Firebase Storage
- **Dark Mode** -- System-aware theme with manual override

## Screenshots

<p align="center">
  <img src="./docs/screenshots/home.png" width="200" alt="Home Screen" />
  &nbsp;&nbsp;
  <img src="./docs/screenshots/board.png" width="200" alt="Kanban Board" />
  &nbsp;&nbsp;
  <img src="./docs/screenshots/chat.png" width="200" alt="Chat Screen" />
  &nbsp;&nbsp;
  <img src="./docs/screenshots/profile.png" width="200" alt="Profile Screen" />
</p>

> Screenshots are from the latest development build. UI may vary slightly in production.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React Native 0.73 + Expo SDK 50 |
| Language | TypeScript 5.3 |
| Navigation | React Navigation 6 |
| State Management | Zustand 4.4 |
| Backend | Firebase (Auth, Firestore, Storage, Cloud Functions) |
| Real-Time | Socket.io 4.7 + Firestore onSnapshot |
| Notifications | Expo Notifications + Firebase Cloud Messaging |
| Drag & Drop | react-native-draggable-flatlist |
| Styling | React Native StyleSheet + custom design tokens |
| Testing | Jest + React Native Testing Library |
| CI/CD | GitHub Actions + EAS Build |

## Getting Started

### Prerequisites

- Node.js >= 18.0
- npm >= 9.0 or yarn >= 1.22
- Expo CLI (`npm install -g expo-cli`)
- iOS: Xcode 15+ and CocoaPods
- Android: Android Studio with SDK 34+
- Firebase project with Blaze plan (for Cloud Functions)

### Installation

```bash
# Clone the repository
git clone https://github.com/nicolaslumbert/taskflow-app.git
cd taskflow-app

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Firebase config and API keys
```

### Firebase Setup

1. Create a new Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable Authentication (Email/Password + Google Sign-In)
3. Create a Firestore database in production mode
4. Enable Firebase Storage
5. Copy your Firebase config to `.env`

```env
EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=000000000000
EXPO_PUBLIC_FIREBASE_APP_ID=1:000000000000:web:abcdef123456
```

### Running the App

```bash
# Start the Expo development server
npx expo start

# iOS Simulator
npx expo run:ios

# Android Emulator
npx expo run:android

# Run on physical device
# Scan the QR code from the Expo dev server with Expo Go
```

### Deploy Firestore Rules

```bash
firebase deploy --only firestore:rules
```

## Project Structure

```
taskflow-app/
├── src/
│   ├── App.tsx                  # Root component with providers
│   ├── navigation/
│   │   └── AppNavigator.tsx     # Stack + Tab navigation config
│   ├── screens/
│   │   ├── HomeScreen.tsx       # Project list dashboard
│   │   ├── BoardScreen.tsx      # Kanban board with drag & drop
│   │   ├── ChatScreen.tsx       # Real-time project chat
│   │   └── ProfileScreen.tsx    # User profile & settings
│   ├── components/
│   │   ├── TaskCard.tsx         # Draggable task card
│   │   ├── KanbanColumn.tsx     # Board column container
│   │   ├── ChatBubble.tsx       # Chat message bubble
│   │   └── ProjectCard.tsx      # Project summary card
│   ├── services/
│   │   ├── firebase.ts          # Firebase initialization
│   │   ├── websocket.ts         # Socket.io client
│   │   └── notifications.ts    # Push notification service
│   ├── store/
│   │   ├── useTaskStore.ts      # Task state management
│   │   ├── useAuthStore.ts      # Authentication state
│   │   └── useChatStore.ts      # Chat state management
│   ├── hooks/
│   │   └── useRealtime.ts       # Firestore subscription hook
│   ├── types/
│   │   └── index.ts             # TypeScript interfaces
│   └── utils/
│       └── colors.ts            # Design token constants
├── firebase.json                # Firebase project config
├── firestore.rules              # Security rules
├── app.json                     # Expo configuration
├── tsconfig.json                # TypeScript config
├── package.json                 # Dependencies
└── README.md
```

## Testing

```bash
# Run unit tests
npm test

# Run tests with coverage
npm run test:coverage

# Run e2e tests (requires running emulator)
npm run test:e2e
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for details on our code of conduct and development process.

## License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) file for details.

## Author

**Nicolas Lumbert** -- [GitHub](https://github.com/nicolaslumbert) | [LinkedIn](https://linkedin.com/in/nicolaslumbert)

---

<p align="center">
  Built with care by Nicolas Lumbert
</p>
