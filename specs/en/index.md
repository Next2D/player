# Next2D Player

Next2D Player is a high-performance 2D rendering engine using WebGL/WebGPU. It provides Flash Player-like functionality on the web, supporting vector graphics, Tween animations, text, audio, video, and more.

## Key Features

- **High-Speed Rendering**: Fast 2D rendering using WebGL/WebGPU
- **Multi-Platform**: Supports desktop to mobile devices
- **Rich Filters**: Supports Blur, DropShadow, Glow, Bevel, and more

## Rendering Pipeline

An overview of the pipeline that enables Next2D Player's high-speed rendering.

```mermaid
flowchart TB
    %% Main Drawing Flow Chart
    subgraph MainFlow["Drawing Flow Chart - Main Rendering Pipeline"]
        direction TB

        subgraph Inputs["Display Objects"]
            Shape["Shape<br/>(Bitmap/Vector)"]
            TextField["TextField<br/>(canvas2d)"]
            Video["Video Element"]
        end

        Shape --> MaskCheck
        TextField --> MaskCheck
        Video --> MaskCheck

        MaskCheck{"mask<br/>rendering?"}

        MaskCheck -->|YES| DirectRender["Direct Rendering"]
        DirectRender -->|drawArrays| FinalRender

        MaskCheck -->|NO| CacheCheck1{"cache<br/>exists?"}

        CacheCheck1 -->|NO| TextureAtlas["Texture Atlas<br/>(Binary Tree Packing)"]
        TextureAtlas --> Coordinates

        CacheCheck1 -->|YES| Coordinates["Coordinates DB<br/>(x, y, w, h)"]

        Coordinates --> FilterBlendCheck{"filter or<br/>blend?"}

        FilterBlendCheck -->|NO| MainArrays
        FilterBlendCheck -->|YES| NeedCache{"cache<br/>exists?"}

        NeedCache -->|NO| CacheRender["Render to Cache"]
        CacheRender --> TextureCache
        NeedCache -->|YES| TextureCache["Texture Cache"]

        TextureCache -->|drawArrays| FinalRender

        MainArrays["Instanced Arrays<br/>━━━━━━━━━━━━━━━<br/>matrix<br/>colorTransform<br/>Coordinates<br/>━━━━━━━━━━━━━━━<br/><b>Batch Rendering</b>"]

        MainArrays -->|drawArraysInstanced<br/><b>Multiple objects in one call</b>| FinalRender["Final Rendering"]

        FinalRender -->|60fps| MainFramebuffer["Main Framebuffer<br/>(Display)"]
    end

    %% Branch Flow for Filter/Blend/Mask
    subgraph BranchFlow["Filter/Blend/Mask - Branch Processing"]
        direction TB

        subgraph FilterInputs["Display Objects"]
            Shape2["Shape<br/>(Bitmap/Vector)"]
            TextField2["TextField<br/>(canvas2d)"]
            Video2["Video Element"]
        end

        Shape2 --> CacheCheck2
        TextField2 --> CacheCheck2
        Video2 --> CacheCheck2

        CacheCheck2{"cache<br/>exists?"}

        CacheCheck2 -->|NO| EffectRender["Effect Rendering"]
        CacheCheck2 -->|YES| BranchArrays
        EffectRender --> BranchArrays

        BranchArrays["Instanced Arrays<br/>━━━━━━━━━━━━━━━<br/>matrix<br/>colorTransform<br/>Coordinates<br/>━━━━━━━━━━━━━━━<br/><b>Batch Rendering</b>"]

        BranchArrays -->|drawArraysInstanced<br/><b>Multiple objects in one call</b>| BranchRender["Effect Result"]

        BranchRender -->|filter/blend| TextureCache
    end

    %% Connections between flows
    FilterBlendCheck -.->|"trigger<br/>branch flow"| BranchFlow
    BranchArrays -.->|"rendering info<br/>(coordinates)"| MainArrays
```

### Pipeline Features

- **Batch Rendering**: Render multiple objects in a single GPU call
- **Texture Cache**: Efficiently process filters and blend effects
- **Binary Tree Packing**: Optimal memory usage with texture atlas
- **60fps Rendering**: Smooth animations at high frame rates

## DisplayList Architecture

Next2D Player uses a DisplayList architecture similar to Flash Player.

### Main Class Hierarchy

```
DisplayObject (base class)
├── InteractiveObject
│   ├── DisplayObjectContainer
│   │   ├── Sprite
│   │   │   └── MovieClip
│   │   └── Stage
│   └── TextField
├── Shape
├── ShapeBatch
└── Video
```

### DisplayObjectContainer

Container class that can hold child objects:

- `addChild(child)`: Add child to the front
- `addChildAt(child, index)`: Add child at specified index
- `removeChild(child)`: Remove child
- `getChildAt(index)`: Get child by index
- `getChildByName(name)`: Get child by name

### MovieClip

DisplayObject with timeline animation:

- `play()`: Start timeline playback
- `stop()`: Stop timeline
- `gotoAndPlay(frame)`: Go to frame and play
- `gotoAndStop(frame)`: Go to frame and stop
- `currentFrame`: Current frame number
- `totalFrames`: Total number of frames

## Basic Usage

To start the player, specify the stage width, height, and frame rate (1–60 fps). `createRootMovieClip()` returns a `Promise<Sprite>`. Use `await` to get the root `Sprite` added to the stage once the player is ready to render. To use a timeline, add a `MovieClip` to the root.

```typescript
const { MovieClip, Shape } = next2d.display;
const { DropShadowFilter } = next2d.filters;

const root = await next2d.createRootMovieClip(800, 600, 60, {
    bgColor: "#ffffff"
});

const mc = root.addChild(new MovieClip());
const shape = mc.addChild(new Shape());
shape.graphics.beginFill(0x3498db).drawRect(0, 0, 100, 60).endFill();

mc.x = 100;
mc.y = 100;
mc.rotation = 15;
mc.filters = [new DropShadowFilter(4, 45, 0x000000, 0.5)];
```

### Startup Options

Pass the following options as the fourth argument to `createRootMovieClip()` or the second argument to `next2d.load()`.

| Option | Type | Description |
|-----------|------|------|
| `tagId` | string | ID of the HTML element that hosts the player |
| `width`, `height` | number | Width and height of the display area in pixels. Specify both values |
| `fullScreen` | boolean | Whether to fill the entire window |
| `bgColor` | string | Background color (e.g., `"#ffffff"`) |
| `cacheStoreLimit` | number | Maximum number of cache entries. Omit this option or set it to 0 for no limit. When the count exceeds the limit, the player removes the least recently used entries first |

### captureToCanvas

After startup, call `next2d.captureToCanvas(displayObject, options?)` to draw a display object to a canvas. It returns a `Promise<HTMLCanvasElement>`.

```typescript
const { Shape } = next2d.display;
const shape = new Shape();
shape.graphics.beginFill(0x3498db).drawCircle(32, 32, 32).endFill();

const canvas = await next2d.captureToCanvas(shape, {
    bgColor: "#ffffff",
    bgAlpha: 1
});
console.log(canvas.toDataURL());
```

In addition to the background color and opacity, you can specify a transformation matrix (`matrix`), a color transform (`colorTransform`), a destination canvas (`canvas`), and video synchronization (`videoSync`).

## Loading JSON Data

For this example, place `animation.json` exported from Open Animation Tool in the same directory as the HTML file. Use `next2d.load()` to start the player from JSON. The player uses the stage size and frame rate specified in the JSON file.

```typescript
await next2d.load("animation.json");
```

To add an animation to a running player, use `Loader`. A `Loader` cannot start the player on its own. If you already have the JSON object, load it with `await loader.loadJSON(json)`.

```typescript
const { Loader, stage } = next2d.display;
const { URLRequest } = next2d.net;

const loader = new Loader();
await loader.load(new URLRequest("animation.json"));
const content = loader.content;
if (content) {
    stage.addChild(content);
}
```

## Related Documentation

### Display Objects
- [DisplayObject](/en/reference/player/display-object) - Base class for all display objects
- [MovieClip](/en/reference/player/movie-clip) - Timeline animation
- [Sprite](/en/reference/player/sprite) - Child object management and pointer interaction
- [Shape](/en/reference/player/shape) - Drawing vector shapes and images
- [ShapeBatch](/en/reference/player/shape-batch) - Drawing many copies of a shape or image in a single batch
- [TextField](/en/reference/player/text-field) - Text display and input
- [Video](/en/reference/player/video) - Video playback

### Systems
- [Event System](/en/reference/player/events) - Mouse, keyboard, touch events
- [Filters](/en/reference/player/filters) - Blur, DropShadow, Glow, etc.
- [Sound](/en/reference/player/sound) - Audio playback and sound effects
- [Tween Animation](/en/reference/player/tween) - Programmatic animation
