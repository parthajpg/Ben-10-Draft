import Phaser from "phaser";
import { COLORS } from "./theme";
import { BootScene } from "./scenes/BootScene";
import { MenuScene } from "./scenes/MenuScene";
import { LobbyScene } from "./scenes/LobbyScene";
import { DraftScene } from "./scenes/DraftScene";
import { BattleRevealScene } from "./scenes/BattleRevealScene";
import { ResultsScene } from "./scenes/ResultsScene";
import { CollectionScene } from "./scenes/CollectionScene";
import { HistoryScene, HowToPlayScene, SettingsScene } from "./scenes/InfoAndSettingsScenes";
import { AuctionLobbyScene } from "./scenes/AuctionLobbyScene";
import { AuctionArenaScene } from "./scenes/AuctionArenaScene";
import { AuctionPlacementScene } from "./scenes/AuctionPlacementScene";
import { AuctionBattleScene } from "./scenes/AuctionBattleScene";
import { ProfileScene } from "./scenes/ProfileScene";
import { ClashTestScene } from "./scenes/ClashTestScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "app",
  width: 1280,
  height: 720,
  backgroundColor: COLORS.ALIEN_BLACK,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    MenuScene,
    LobbyScene,
    DraftScene,
    BattleRevealScene,
    ResultsScene,
    CollectionScene,
    HowToPlayScene,
    HistoryScene,
    SettingsScene,
    AuctionLobbyScene,
    AuctionArenaScene,
    AuctionPlacementScene,
    AuctionBattleScene,
    ProfileScene,
    ClashTestScene,
  ],
};

new Phaser.Game(config);
