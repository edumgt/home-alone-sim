# Home Alone

[한국어](README.md) | English

A browser-based 3D life simulation about furnishing your home, dealing with everyday chores, and moving into bigger homes. The game interface is in Korean.

## Screenshots

### Title screen
![Title screen](docs/screenshots/title.png)

### Life at home and everyday events
![Gameplay](docs/screenshots/gameplay.png)

### Furniture shop and upgrades
![Furniture shop](docs/screenshots/shop.png)

## Features

- Buy and arrange furniture, including chairs, sofas, and TVs, and upgrade items up to four tiers.
- Earn money by resolving chores and relaxing in front of the TV.
- Experience changing seasons and weather, and repair damage caused by disasters.
- Build up your interior score and savings to progress through four homes, from a studio to a Han River-view penthouse.
- Progress is saved in browser local storage. Continue in the same browser; clearing its data also removes the save.

## Getting started

You need Node.js 20 or later, npm, and a browser with WebGL support.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and select **집 꾸미기 시작** (start decorating). No API key is required to run the base game.

For a production server:

```bash
npm run build
npm run start
```

## Controls

| Action | Control |
| --- | --- |
| Move | WASD, arrow keys, or click the floor |
| Camera | Drag to rotate; scroll to zoom |
| Relax and watch TV | Click a chair, sofa, or TV |
| Resolve a chore | Click its marker or press `E` / `Space` |
| Arrange furniture | Select an item in **가구 배치** (furniture placement) mode, click the floor, and press `R` to rotate |
| Repair the house | Press `F`, use the **집 수리** (repair) button, or click a damaged wall |

The in-game **매뉴얼** (manual) explains the game and moving requirements in more detail.

## Tech stack

Next.js, React, TypeScript, Three.js, Tailwind CSS
