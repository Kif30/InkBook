# InkBook

**A digital notebook with the feel of handwritten notes.**

InkBook is a desktop note-taking application designed to provide a notebook-like writing experience on your computer. It combines a familiar paper-inspired interface with digital organisation and customisation.

## Features

- **Digital Notebooks** – Create and manage notebooks and their pages.
- **Paper Styles** – Choose from different notebook paper appearances.
- **Text Customisation** – Customise fonts and text formatting.
- **Page Management** – Organise and navigate notebook pages.
- **Local Storage** – Keep your notebooks and notes stored locally.
- **PDF Export** – Export notebook pages as PDF documents.

## Screenshots

<!-- Add application screenshots here -->

| Home Screen | Notebook Editor |
|---|---|
| Add screenshot here | Add screenshot here |

## Tech Stack

- Electron
- React
- TypeScript
- Vite
- CSS

## Installation

### Windows

1. Visit the [Releases](https://github.com/Kif30/InkBook/releases) page.
2. Download the latest Windows installer.
3. Run the installer.
4. Launch InkBook.

## Development Setup

### Prerequisites

- Node.js
- npm
- Git

### Clone the repository

```bash
git clone https://github.com/Kif30/InkBook.git
cd InkBook
```

### Install dependencies

```bash
cd desktop
npm install
```

### Run the application

```bash
npm run desktop
```

### Build for Windows

```bash
npm run package:win
```

The packaged Windows installer will be generated in the project's `release` directory.

## Project Structure

```text
InkBook/
├── desktop/
│   ├── src/
│   │   ├── main/
│   │   ├── preload/
│   │   ├── renderer/
│   │   └── shared/
│   ├── tests/
│   └── package.json
├── release/
├── .gitignore
└── README.md
```

## Platform Support

- Windows 10/11 (64-bit)

## Project Status

InkBook is under active development. Features and improvements are being added as development progresses.

## Licence

All rights reserved. This project is currently proprietary. You may view the source code, but copying, redistributing, modifying, or commercially using it requires permission from the copyright owner.

---

**Developed by Syed Akif**

[GitHub Repository](https://github.com/Kif30/InkBook)