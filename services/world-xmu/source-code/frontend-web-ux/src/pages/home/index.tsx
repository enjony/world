/** @jsxImportSource ../../shared/dom */
import { gameTitle } from "../../shared/site";
import { stops } from "../../../../backend-service/landmarks";
function Header() {
  return (
    <>
      <header>
        <button id="mapButton" aria-label="打开地图">
          <canvas id="radar" width="340" height="340"></canvas>
        </button>
        <div id="place">
          <strong id="location">厦门大学</strong>
          <div id="english">XIAMEN UNIVERSITY</div>
          <button id="tour">
            探索进度 <b id="count">0 / {stops.length}</b>
          </button>
        </div>
        <Tools />
      </header>
    </>
  );
}
function Menu() {
  return (
    <dialog id="menu">
      <div className="title">
        <h1>{gameTitle}</h1>
        <div className="sceneShortcuts">
          <button id="trialOpen" aria-haspopup="dialog" title="厦园挑战 (R)">
            厦园挑战
          </button>
          <button id="collegeTour">院系导览</button>
          <button id="sceneTour">厦园风景</button>
          <button id="sportsTour">运动场馆</button>
        </div>
        <small id="quality"></small>
        <button id="close" aria-label="关闭">
          ×
        </button>
      </div>
      <div className="columns">
        <TravelMap />
        <div>
          <div className="mapHeading">
            <button id="birdOpen" title="在三维地图里查找楼宇和景点">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10" cy="10" r="6.8" />
                <path d="m15 15 6 6" />
              </svg>
              鸟瞰 · 查楼
            </button>
            <button id="parked">回到车旁</button>
          </div>
          <ol id="places"></ol>
          <p id="instructions"></p>
        </div>
      </div>
      <section id="experience" aria-label="漫游选项">
        <button id="appearance" title="切换服装 (T)">
          换装
        </button>
        <button id="hour" title="调整光照 (N)">
          时段
        </button>
        <button id="albumOpen" aria-haspopup="dialog" title="最后三张 · 毕业留影 (P)">
          毕业留影
        </button>
        <a href="/sky-view?mode=sandbox" target="_blank" rel="noopener">
          校园沙盘 ↗
        </a>
      </section>
      <MapCredit />
      <div className="saveInfo">
        <p id="saveStatus" role="status">
          正在读取本机存档…
        </p>
        <button id="importSave" disabled>
          导入旧存档
        </button>
      </div>
      <div className="buttons">
        <button id="save" disabled>
          保存进度
        </button>
        <button id="photos">校园取景</button>
        <button id="reset">返回校门</button>
        <button id="resume">继续游戏</button>
      </div>
    </dialog>
  );
}
export function Home() {
  return (
    <>
      <canvas id="world" aria-label="厦门大学第三人称探索游戏"></canvas>
      <div id="status" role="status">
        <strong>{gameTitle}</strong>
        <small>XIAMEN UNIVERSITY</small>
        <i />
      </div>
      <main id="hud" hidden>
        <Header />
        <CompactMap />
        <output id="notice" hidden></output>
        <div id="vehicle" hidden>
          <b id="speed">0</b> km/h
        </div>
        <Actions />
        <div id="help"></div>
        <button id="target" disabled>
          <svg id="bearing" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3 21 21 12 16 3 21Z" fill="currentColor" />
          </svg>
          <span id="destination"></span>
        </button>
      </main>
      <Menu />
      <dialog id="trialPanel" aria-label="厦园挑战">
        <form method="dialog" className="buttons">
          <span role="status">正在打开挑战…</span>
          <button>取消</button>
        </form>
      </dialog>
      <dialog id="album" aria-label="最后三张 · 毕业留影">
        <form method="dialog" className="buttons">
          <span role="status">正在打开相册…</span>
          <button>取消</button>
        </form>
      </dialog>
      <dialog id="feedback" aria-label="反馈问题">
        <form method="dialog" className="buttons">
          <span role="status">正在打开反馈…</span>
          <button>取消</button>
        </form>
      </dialog>
      <RestoreDialog />
      <Viewfinder />
    </>
  );
}

function RestoreDialog() {
  return (
    <dialog id="returning">
      <h2>导入旧版存档？</h2>
      <p>导入将替换此浏览器中的进度，并返回旧存档的位置。服务器上的旧存档会保留。</p>
      <div className="buttons">
        <button id="guest">取消</button>
        <button id="restore">确认导入</button>
      </div>
    </dialog>
  );
}

function Tools() {
  return (
    <section className="tools" aria-label="游戏工具">
      <button
        id="reportIssue"
        className="round"
        aria-label="反馈问题"
        aria-haspopup="dialog"
        aria-controls="feedback"
        title="反馈问题"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2Z" />
          <path d="M12 7v4m0 3h.01" />
        </svg>
      </button>
      <button
        id="audio"
        className="round"
        aria-label="游戏音效"
        title="游戏音效"
        aria-pressed="false"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 9h4l5-4v14l-5-4H3Z" />
          <path className="mute" d="M16 10l5 5m0-5-5 5" />
          <path className="playing" d="M16 9q3 3 0 6m3-9q6 6 0 12" />
        </svg>
      </button>
      <button id="center" className="round" aria-label="视角回正" title="视角回正 (C)">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="7.5" />
          <circle cx="12" cy="12" r="2" />
          <path d="M12 2v4m0 12v4M2 12h4m12 0h4" />
        </svg>
      </button>
      <button id="pause" className="round" aria-label="暂停" title="暂停 (Esc)">
        <svg viewBox="0 0 24 24">
          <path d="M8 5v14M16 5v14" strokeWidth="4" />
        </svg>
      </button>
    </section>
  );
}

function Viewfinder() {
  return (
    <nav id="viewfinder" hidden aria-label="校园取景">
      <section id="sceneGuide" hidden aria-label="场景导览">
        <div className="sceneHead">
          <span id="sceneIndex" />
          <button id="prevScene" aria-label="上一处场景">
            ‹
          </button>
          <button id="nextScene" aria-label="下一处场景">
            ›
          </button>
        </div>
        <div aria-live="polite">
          <strong id="sceneName" />
          <span id="sceneBuilding" />
          <p id="sceneNote" />
        </div>
      </section>
      <div id="photoTools">
        <span>拖动环视</span>
        <input
          id="photoZoom"
          aria-label="取景变焦"
          type="range"
          min="0.7"
          max="3"
          step="0.05"
          defaultValue="1"
        />
        <button id="resetPhoto">复位</button>
        <button id="savePhoto">保存照片</button>
      </div>
      <div id="lenses">
        <select aria-label="实景机位" id="placeStudy">
          <option value="">校园全览</option>
        </select>
        <select aria-label="光照条件" id="lightStudy">
          <option>晴天</option>
          <option>日落</option>
          <option>夜景</option>
          <option>阴天</option>
        </select>
        <button id="plinth" hidden>
          读铭文
        </button>
      </div>
      <button id="backView" aria-label="上一个视角">
        ‹
      </button>
      <span id="caption" />
      <button id="nextView" aria-label="下一个视角">
        ›
      </button>
      <button id="visitDock" hidden>
        从浮桥出发
      </button>
      <button id="visitSite" hidden>
        在此步行
      </button>
      <button id="visitGate" hidden>
        从校门出发
      </button>
      <button id="endView">返回游戏</button>
    </nav>
  );
}

function Actions() {
  return (
    <>
      <div id="stick" className="touch">
        <div></div>
      </div>
      <div id="actions">
        <button id="bike" title="摩托车或飞翼 (B)">
          <kbd>B</kbd>
          <span>摩托</span>
        </button>
        <button id="flight" title="腾云或降落 (F)">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 18a4.6 4.6 0 1 1 1-9 6 6 0 0 1 11.5 1.6A3.7 3.7 0 1 1 19 18H6Z" />
          </svg>
          <kbd>F</kbd>
          <span>腾云</span>
        </button>
        <button id="perspective" title="切换空中视角 (V)" hidden>
          <kbd>V</kbd>
          <span>第一人称</span>
        </button>
        <button id="rise" className="touch" hidden>
          上升
        </button>
        <button id="sink" className="touch" hidden>
          下降
        </button>
        <button id="enter" hidden>
          <kbd>E</kbd>
          <span>上车</span>
        </button>
        <button id="boost" className="touch">
          冲刺
        </button>
        <button id="gas" className="touch" hidden>
          油门
        </button>
      </div>
    </>
  );
}

function MapCredit() {
  return (
    <div className="credit">
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap contributors · ODbL
      </a>
      {" · "}
      <a download="siming.json" href="/assets/siming-20261221.json">
        地图数据
      </a>
    </div>
  );
}

function CompactMap() {
  return (
    <>
      <canvas
        id="compact"
        width="620"
        height="520"
        aria-label="校园小地图，点击传送"
        title="点击地图传送 · M 收起"
        hidden
      />
      <a
        id="attribution"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap
      </a>
    </>
  );
}

function TravelMap() {
  return (
    <div className="mapPanel">
      <canvas
        id="atlas"
        width="620"
        height="520"
        aria-label="厦门大学与周边景点地图，点击传送"
      ></canvas>
      <div className="climbRoutes">
        <button id="busOpen" aria-haspopup="dialog">
          公交
        </button>
        <button id="slopeOpen" aria-haspopup="dialog">
          坡度图
        </button>
        <button id="lingyun">从凌云路出发 · 634 米</button>
        <button id="law">从法学院出发 · 860 米</button>
      </div>
      <p id="mapHint" role="status" />
      <span id="travelPreview" hidden />
    </div>
  );
}
