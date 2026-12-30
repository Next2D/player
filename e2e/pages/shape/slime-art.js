// SlimeTenPuzzle のスライムの絵 (待機中 / 選択中)。曲線・単色・グラデーションを重ねた、実際のゲームの図形
// Slime art of SlimeTenPuzzle (waiting / selected): real game shapes layering curves, solid and gradient fills

export const SLIME_COLORS = {
    "blue": {
        "horn": "#28aeff",
        "body": "#28aeff",
        "bodyBg": "#35d4ff",
        "buttonBg": "#1999ef",
        "buttonAlpha": 0.5,
        "bodyGradient": [
            "rgb(191, 255, 255)",
            "rgb(187, 254, 255)",
            "rgb(177, 253, 255)",
            "rgb(160, 250, 255)",
            "rgb(137, 247, 255)",
            "rgb(107, 243, 255)",
            "rgb(76, 239, 255)"
        ],
        "mouthBg": "#28aeff",
        "mouth": "#1989d5",
        "eyeBg": "#2B93D8",
        "eyeball": "#298ccb",
        "eyeGradient": [
            "#88edff",
            "rgb(124, 229, 255)",
            "rgb(111, 220, 255)",
            "rgb(106, 217, 255)"
        ],
        "eyes": [
            "#1b74be",
            "#1b4883"
        ],
        "openMouthBg": "#2b93d8"
    },
    "yellow": {
        "horn": "#ffda40",
        "body": "#ffda40",
        "bodyBg": "#ffff40",
        "buttonBg": "#efc100",
        "buttonAlpha": 1,
        "bodyGradient": [
            "rgb(255, 255, 64)",
            "rgb(255, 255, 64)",
            "rgb(255, 255, 64)",
            "rgb(255, 255, 64)",
            "rgb(255, 255, 64)",
            "rgb(255, 255, 64)",
            "rgb(255, 255, 64)"
        ],
        "mouthBg": "#ffbf19",
        "mouth": "#cc7e00",
        "eyeBg": "#ffbf19",
        "eyeball": "#cf8000",
        "eyeGradient": [
            "#e0d400",
            "rgb(224, 209, 0)",
            "rgb(224, 206, 0)",
            "rgb(224, 205, 0)"
        ],
        "eyes": [
            "#a84f00",
            "#a82300"
        ],
        "openMouthBg": "#ffbf19"
    },
    "green": {
        "horn": "#49ce49",
        "body": "#56dc59",
        "bodyBg": "#a0ff59",
        "buttonBg": "#46c646",
        "buttonAlpha": 1,
        "bodyGradient": [
            "rgb(237, 255, 89)",
            "rgb(233, 255, 89)",
            "rgb(223, 255, 89)",
            "rgb(206, 255, 89)",
            "rgb(183, 255, 89)",
            "rgb(153, 255, 89)",
            "rgb(122, 255, 89)"
        ],
        "mouthBg": "#40bf40",
        "mouth": "#318431",
        "eyeBg": "#40bf40",
        "eyeball": "#27a114",
        "eyeGradient": [
            "#86ff61",
            "rgb(122, 248, 97)",
            "rgb(109, 241, 97)",
            "rgb(104, 238, 97)"
        ],
        "eyes": [
            "#198907",
            "#195d00"
        ],
        "openMouthBg": "#40bf40"
    },
    "purple": {
        "horn": "#9b48f0",
        "body": "#9b48f0",
        "bodyBg": "#c16ef0",
        "buttonBg": "#9934ed",
        "buttonAlpha": 1,
        "bodyGradient": [
            "rgb(255, 178, 240)",
            "rgb(253, 176, 240)",
            "rgb(247, 173, 240)",
            "rgb(238, 167, 240)",
            "rgb(224, 158, 240)",
            "rgb(208, 148, 240)",
            "rgb(191, 137, 240)"
        ],
        "mouthBg": "#9934ed",
        "mouth": "#652ebc",
        "eyeBg": "#9934ed",
        "eyeball": "#6743ba",
        "eyeGradient": [
            "#c6a4ff",
            "rgb(186, 156, 255)",
            "rgb(173, 147, 255)",
            "rgb(168, 144, 255)"
        ],
        "eyes": [
            "#592bad",
            "#590072"
        ],
        "openMouthBg": "#9934ed"
    }
};

export const drawSlimeWait = (graphics, colorObject, Matrix) => {
    const matrix1 = new Matrix(0.0565146484375, 0, 0, 0.04688146972656, 57.08199, 49.9827);
    const matrix2 = new Matrix();
    matrix2.createGradientBox(19.11, 15.58, 11.42 * Math.PI / 180, 5.2, 42.6);
    matrix2.scale(0.864, 0.864);
    const matrix3 = new Matrix(0.0075617, 0.0029939, -0.0042796, 0.0055948, 56.75, 41.32);
    const matrix5 = new Matrix();
    matrix5.createGradientBox(36.22, 32.13, 94.28 * Math.PI / 180, 36.22 / 2, 32.13 / 2);
    const matrix6 = new Matrix(0.01033935546875, 0, 0, 0.01033935546875, 36.65, 35.73);
    const matrix7 = new Matrix();
    matrix7.createGradientBox(16.2, 15.7, -70.0293 * Math.PI / 180, 38.77 - 16.2 / 2, 32.78 - 15.7 / 2);
    const matrix8 = new Matrix();
    matrix8.createGradientBox(36.22, 32.13, 88.15 * Math.PI / 180, 36.22 / 2, 32.13 / 2);
    const matrix9 = new Matrix(-0.0103515625, 0, 0, -0.0103515625, 77.0802, 35.73);
    const matrix10 = new Matrix();
    matrix10.createGradientBox(16.2, 15.7, -110.01 * Math.PI / 180, 66.83891, 24.89758);
    const matrix11 = new Matrix();
    matrix11.createGradientBox(19.11, 15.58, 11.42 * Math.PI / 180, 106.6, 42);
    matrix11.scale(0.864, 0.864);

    graphics
        // 影
        .beginFill(0, 0.2)
        .moveTo(10.32, 89.32)
        .cubicCurveTo(10.32, 81.455464, 31.731536, 75.08, 58.144, 75.08)
        .cubicCurveTo(84.556464, 75.08, 105.968, 81.455464, 105.968, 89.32)
        .cubicCurveTo(105.968, 97.184536, 84.556464, 103.56, 58.144, 103.56)
        .cubicCurveTo(31.731536, 103.56, 10.32, 97.184536, 10.32, 89.32)
        .endFill()
        // スライム
        .beginFill(colorObject.horn)
        .moveTo(65.15, 10.73)
        .cubicCurveTo(77.84, 6.5, 79.83, -0.3, 84.68, 0.01)
        .cubicCurveTo(89.12, 0.29, 92.22, 11.57, 91.38, 18.62)
        .lineTo(91.38, 18.62)
        .lineTo(65.14999, 10.72)
        .lineTo(65.15, 10.73)
        .endFill()
        .beginFill(colorObject.bodyBg)
        .moveTo(112.83, 58.36)
        .cubicCurveTo(110.67, 85.74, 86.08, 96.23, 56.91, 96.28)
        .cubicCurveTo(27.74, 96.23, 3.15001, 85.74, 0.99001, 58.36)
        .cubicCurveTo(-1.27, 31.08, 23.74, 6.24, 56.91, 6.27)
        .cubicCurveTo(90.08, 6.25, 115.09, 31.08, 112.83, 58.36)
        .endFill()
        .beginFill(colorObject.body)
        .moveTo(113.68, 61.12)
        .cubicCurveTo(111.48, 88.49, 86.52, 98.91, 56.91, 98.96)
        .cubicCurveTo(27.3, 98.91, 2.34, 88.49, 0.14, 61.12)
        .cubicCurveTo(-2.15, 33.84, 23.23, 8.91, 56.91, 8.94)
        .cubicCurveTo(90.59, 8.92, 115.97, 33.84, 113.68, 61.12)
        .endFill()
        .beginFill(colorObject.buttonBg, colorObject.buttonAlpha)
        .moveTo(19.65, 81.51)
        .cubicCurveTo(19.65, 74.17014, 36.60498, 68.22, 57.52, 68.22)
        .cubicCurveTo(78.43503, 68.22, 95.39, 74.17014, 95.39, 81.51)
        .cubicCurveTo(95.39, 88.84987, 78.43503, 94.8, 57.52, 94.8)
        .cubicCurveTo(36.60498, 94.8, 19.65, 88.84987, 19.65, 81.51)
        .endFill()
        .beginGradientFill(
            "radial",
            colorObject.bodyGradient,
            [0.7, 0.68, 0.62, 0.51, 0.37, 0.19, 0],
            [0, 30, 68, 114, 160, 209, 255],
            matrix1
        )
        .moveTo(108.92, 56.01)
        .cubicCurveTo(107.1, 80.81, 84.2, 90.41, 56.92, 90.45)
        .cubicCurveTo(29.64, 90.41, 6.73, 80.81, 4.92, 56.01)
        .cubicCurveTo(3.01, 31.29, 26.27, 8.92, 56.91, 8.94)
        .cubicCurveTo(87.55, 8.92, 110.81, 31.29, 108.92, 56.01)
        .endFill()
        .beginGradientFill(
            "radial",
            [0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF],
            [0.70, 0.46, 0.32, 0.20, 0.11, 0.05, 0.01, 0.00],
            [0, 54, 92, 128, 163, 196, 227, 255],
            matrix2
        )
        .moveTo(22.57, 40.73)
        .cubicCurveTo(22.27, 44.77, 17.78, 49.17, 12.56, 50.64)
        .cubicCurveTo(7.34, 52.11, 3.29, 50.09, 3.48, 46.04)
        .cubicCurveTo(3.67, 41.99, 8.12, 37.45, 13.45, 35.99)
        .cubicCurveTo(18.78, 34.53, 22.88, 36.68, 22.57, 40.73)
        .endFill()
        .beginGradientFill(
            "radial",
            [0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF],
            [1, 0.65, 0.45, 0.29, 0.16, 0.07, 0.02, 0],
            [0, 54, 92, 128, 163, 196, 227, 255],
            matrix3
        )
        .moveTo(63.95, 43.65)
        .cubicCurveTo(62.16, 46.01, 57.65, 46.91, 53.86, 45.74)
        .cubicCurveTo(50.08, 44.56, 48.39, 41.71, 50.12, 39.3)
        .cubicCurveTo(51.85, 36.89, 56.39, 35.88, 60.24, 37.11)
        .cubicCurveTo(64.09, 38.34, 65.74, 41.29, 63.95, 43.65)
        .endFill()
        .beginGradientFill(
            "radial",
            [0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF],
            [0.70, 0.46, 0.32, 0.20, 0.11, 0.05, 0.01, 0.00],
            [0, 54, 92, 128, 163, 196, 227, 255],
            matrix11
        )
        .moveTo(90.92, 40.08)
        .cubicCurveTo(91.22, 44.12, 95.7, 48.53, 100.92, 50.01)
        .cubicCurveTo(106.13, 51.49, 110.19, 49.47, 110.00999, 45.42)
        .cubicCurveTo(109.82999, 41.37, 105.38, 36.83, 100.05, 35.36)
        .cubicCurveTo(94.71999, 33.89, 90.62, 36.04, 90.92, 40.08)
        .endFill()
        .beginFill(colorObject.mouthBg)
        .moveTo(55.38, 63.56)
        .cubicCurveTo(54.35, 63.56, 53.32, 63.54, 52.31, 63.5)
        .cubicCurveTo(37.14, 62.92, 25.22, 58.33, 20.41, 51.24)
        .cubicCurveTo(19.65, 50.12, 19.95, 48.6, 21.06, 47.84)
        .cubicCurveTo(22.18, 47.08, 23.7, 47.38, 24.46, 48.49)
        .cubicCurveTo(28.34, 54.21, 39.08, 58.09, 52.5, 58.61)
        .cubicCurveTo(68.14, 59.21, 82.63, 55.18999, 87.69, 48.82)
        .cubicCurveTo(88.53, 47.75999, 90.07, 47.59, 91.13, 48.43)
        .cubicCurveTo(92.19, 49.27, 92.36001, 50.81, 91.52, 51.87)
        .cubicCurveTo(85.00001, 60.05999, 69.2, 63.55999, 55.38, 63.56)
        .moveTo(88.4808624, 53.521425)
        .cubicCurveTo(86.9068031773, 51.0929500745, 87.0997648155, 48.1721264713, 88.9118505, 46.9975909)
        .cubicCurveTo(90.7239361845, 45.8230553287, 93.4689645688, 46.8395684354, 95.0430237915, 49.2680433609)
        .cubicCurveTo(96.6170830142, 51.6965182864, 96.4241129845, 54.6173473287, 94.6120273, 55.7918829)
        .cubicCurveTo(92.7999416155, 56.9664184713, 90.0549216227, 55.9498999255, 88.4808624, 53.521425)
        .endFill()
        .beginFill(colorObject.mouth)
        .moveTo(92.45, 52.41)
        .cubicCurveTo(79.82999, 66.45, 43.63, 65.62, 27.89, 57.3)
        .cubicCurveTo(25.01, 55.78, 22.25, 53.75, 20.3, 50.87)
        .cubicCurveTo(19.92, 50.31, 20.07, 49.55, 20.63, 49.17)
        .cubicCurveTo(21.2, 48.78, 21.98, 48.95, 22.35, 49.53)
        .cubicCurveTo(23.97, 51.84, 26.41, 53.64, 29.09, 54.98)
        .cubicCurveTo(42.42, 61.19, 60.01, 61.35, 74.17, 58.07)
        .cubicCurveTo(79.78, 56.64, 85.82, 54.38, 89.57, 49.96)
        .cubicCurveTo(91.21, 48.08, 94.06, 50.46, 92.45, 52.41)
        .moveTo(89.7902854, 52.4702908)
        .cubicCurveTo(88.8290278179, 50.9872526135, 88.7974140925, 49.3004141855, 89.7196819, 48.7026299)
        .cubicCurveTo(90.641941316, 48.1048510536, 92.1688448179, 48.8224908135, 93.1301024, 50.305529)
        .cubicCurveTo(94.0913599821, 51.7885671865, 94.122965316, 53.4754110536, 93.2007059, 54.0731899)
        .cubicCurveTo(92.2784380925, 54.6709741855, 90.7515429821, 53.9533289865, 89.7902854, 52.4702908)
        .endFill()
        .beginFill(0xC9FFFF)
        .moveTo(50.53, 34.77)
        .lineTo(20.2, 27.09)
        .cubicCurveTo(23.94, 19.13, 32.35, 14.94, 40.22, 15.65)
        .cubicCurveTo(49.25, 16.47, 53.62, 25.44, 50.53, 34.77)
        .endFill()
        .beginFill(colorObject.eyeBg)
        .moveTo(49.97, 35.7)
        .cubicCurveTo(47, 45.97, 36.33, 48.6, 28.81, 46.98)
        .cubicCurveTo(20.32, 45.15, 16.13, 37.24, 19.17, 29.3)
        .cubicCurveTo(22.21, 21.36, 31.56, 16.36, 40.07, 18.13)
        .cubicCurveTo(48.58, 19.9, 52.35, 27.48, 49.97, 35.7)
        .endFill()
        .beginGradientFill(
            "linear",
            [0xFFFFFF, 0xFFFFFF, 0xE7E7EA, 0xCCCDD3, 0xCFD0D6, 0xDBDBE0, 0xEDEEF0, 0xFFFFFF],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 71, 137, 201, 216, 232, 244, 255],
            matrix5
        )
        .moveTo(50.53, 34.77)
        .cubicCurveTo(47.56, 45.04, 37.15, 47.56, 29.63, 45.94)
        .cubicCurveTo(21.14, 44.11, 16.69, 36.31, 19.73, 28.37)
        .cubicCurveTo(22.77, 20.43, 32.12, 15.43, 40.63, 17.2)
        .cubicCurveTo(49.13, 18.97, 52.91, 26.55, 50.53, 34.77)
        .endFill()
        .beginFill(colorObject.eyeball)
        .moveTo(50.27, 32.71)
        .cubicCurveTo(50.22, 39.07, 44.78, 44.42, 38.12, 44.68)
        .cubicCurveTo(31.46, 44.94, 26.1, 39.99, 26.15, 33.64)
        .cubicCurveTo(26.2, 27.29, 31.64, 21.93, 38.3, 21.67)
        .cubicCurveTo(44.96, 21.41, 50.32, 26.36, 50.27, 32.71)
        .endFill()
        .beginGradientFill(
            "radial",
            colorObject.eyeGradient,
            [1, 0.62, 0.18, 0],
            [0, 51, 163, 255],
            matrix6
        )
        .moveTo(45.38, 35.33)
        .cubicCurveTo(45.31, 39.86, 41.34, 43.71, 36.51, 43.93)
        .cubicCurveTo(31.69, 44.15, 27.84, 40.66, 27.91, 36.13)
        .cubicCurveTo(27.98, 31.6, 31.95, 27.75, 36.78, 27.53)
        .cubicCurveTo(41.6, 27.31, 45.45, 30.8, 45.38, 35.33)
        .endFill()
        .beginGradientFill(
            "linear",
            colorObject.eyes,
            [1, 1],
            [0, 255],
            matrix7
        )
        .moveTo(30.67, 32.78)
        .cubicCurveTo(30.67, 28.44456, 34.29649, 24.93, 38.77, 24.93)
        .cubicCurveTo(43.24351, 24.93, 46.87, 28.44456, 46.87, 32.78)
        .cubicCurveTo(46.87, 37.11543, 43.24351, 40.63, 38.77, 40.63)
        .cubicCurveTo(34.29649, 40.63, 30.67, 37.11543, 30.67, 32.78)
        .endFill()
        .beginFill(0xFFFFFF)
        .moveTo(37.85, 27.64)
        .cubicCurveTo(37.81, 29.4, 36.24, 30.91, 34.34, 31.01)
        .cubicCurveTo(32.44, 31.11, 30.93, 29.76, 30.97, 28)
        .cubicCurveTo(31.01, 26.24, 32.58, 24.73, 34.48, 24.63)
        .cubicCurveTo(36.38, 24.53, 37.89, 25.88, 37.85, 27.64)
        .endFill()
        .beginFill(0xC9FFFF)
        .moveTo(63.19, 34.77)
        .lineTo(93.52, 27.09)
        .cubicCurveTo(89.78, 19.13, 81.37, 14.94, 73.5, 15.65)
        .cubicCurveTo(64.47, 16.47, 60.1, 25.44, 63.19, 34.77)
        .endFill()
        .beginFill(colorObject.eyeBg)
        .moveTo(63.75, 35.7)
        .cubicCurveTo(66.72, 45.97, 77.39, 48.6, 84.91, 46.98)
        .cubicCurveTo(93.4, 45.15, 97.59, 37.24, 94.55, 29.3)
        .cubicCurveTo(91.51, 21.36, 82.16, 16.36, 73.65, 18.13)
        .cubicCurveTo(65.15, 19.9, 61.37, 27.48, 63.75, 35.7)
        .endFill()
        .beginGradientFill(
            "linear",
            [0xFFFFFF, 0xFFFFFF, 0xE7E7EA, 0xCCCDD3, 0xCFD0D6, 0xDBDBE0, 0xEDEEF0, 0xFFFFFF],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 71, 137, 201, 216, 232, 244, 255],
            matrix8
        )
        .moveTo(63.19, 34.77)
        .cubicCurveTo(66.16, 45.04, 76.57, 47.56, 84.09, 45.94)
        .cubicCurveTo(92.57999, 44.11, 97.03, 36.31, 93.99, 28.37)
        .cubicCurveTo(90.95, 20.43, 81.6, 15.43, 73.09, 17.2)
        .cubicCurveTo(64.59, 18.97, 60.81, 26.55, 63.19, 34.77)
        .endFill()
        .beginFill(colorObject.eyeball)
        .moveTo(63.45, 32.71)
        .cubicCurveTo(63.5, 39.07, 68.94, 44.42, 75.6, 44.68)
        .cubicCurveTo(82.25999, 44.94, 87.62, 39.99, 87.57, 33.64)
        .cubicCurveTo(87.52, 27.28, 82.08, 21.93, 75.42, 21.67)
        .cubicCurveTo(68.75999, 21.41, 63.4, 26.36, 63.45, 32.71)
        .endFill()
        .beginGradientFill(
            "radial",
            colorObject.eyeGradient,
            [1, 0.62, 0.18, 0],
            [0, 51, 163, 255],
            matrix9
        )
        .moveTo(68.34, 35.33)
        .cubicCurveTo(68.41, 39.86, 72.38, 43.71, 77.21, 43.93)
        .cubicCurveTo(82.03, 44.15, 85.88, 40.66, 85.81, 36.13)
        .cubicCurveTo(85.74, 31.6, 81.77, 27.75, 76.93999, 27.53)
        .cubicCurveTo(72.12, 27.31, 68.27, 30.8, 68.34, 35.33)
        .endFill()
        .beginGradientFill(
            "linear",
            colorObject.eyes,
            [1, 1],
            [0, 255],
            matrix10
        )
        .moveTo(67.1, 32.78)
        .cubicCurveTo(67.1, 28.30649, 70.61456, 24.68, 74.95, 24.68)
        .cubicCurveTo(79.28543, 24.68, 82.8, 28.30649, 82.8, 32.78)
        .cubicCurveTo(82.8, 37.25351, 79.28543, 40.88, 74.95, 40.88)
        .cubicCurveTo(70.61456, 40.88, 67.1, 37.25351, 67.1, 32.78)
        .endFill()
        .beginFill(0xFFFFFF)
        .moveTo(73.52, 27.64)
        .cubicCurveTo(73.48, 29.4, 71.91, 30.91, 70.00999, 31.01)
        .cubicCurveTo(68.10999, 31.11, 66.59999, 29.76, 66.63999, 28)
        .cubicCurveTo(66.67999, 26.24, 68.24999, 24.73, 70.14999, 24.63)
        .cubicCurveTo(72.05, 24.53, 73.56, 25.88, 73.52, 27.64)
        .endFill();
};

export const drawSlimeSelected = (graphics, colorObject, Matrix) => {
    const matrix1 = new Matrix(0.0565146484375, 0, 0, 0.04688146972656, 57.08199, 49.9827);
    const matrix2 = new Matrix();
    matrix2.createGradientBox(19.11, 15.58, 11.42 * Math.PI / 180, 11.2, 31.6);
    matrix2.scale(0.864, 0.864);
    const matrix3 = new Matrix();
    matrix3.createGradientBox(15.51, 9.84, 0, 60.5, 30.08);
    matrix3.scale(0.864, 0.864);
    const matrix4 = new Matrix();
    matrix4.createGradientBox(92.62, 44.4, -90 * Math.PI / 180, 92.62, 44.4);
    const matrix5 = new Matrix();
    matrix5.createGradientBox(29.22, 26.61, 94.28 * Math.PI / 180, 0, 5.86);
    const matrix6 = new Matrix(0.01033935546875, 0, 0, 0.01033935546875, 39.65, 24.73);
    const matrix7 = new Matrix();
    matrix7.createGradientBox(16.2, 15.7, -70.0293 * Math.PI / 180, 38.77 - 16.2 / 2, 32.78 - 15.7);
    const matrix8 = new Matrix();
    matrix8.createGradientBox(29.22, 26.61, 88.15 * Math.PI / 180, 0, 9.86);
    const matrix9 = new Matrix(-0.0103515625, 0, 0, -0.0103515625, 76.0802, 24.73);
    const matrix10 = new Matrix();
    matrix10.createGradientBox(16.2, 15.7, -110.01 * Math.PI / 180, 76.83891, 12);
    const matrix11 = new Matrix();
    matrix11.createGradientBox(19.11, 15.58, 11.42 * Math.PI / 180, 103, 32.5);
    matrix11.scale(0.864, 0.864);
    const matrix12 = new Matrix();
    matrix12.createGradientBox(92.58, 54.01, 0, 25.5, 62);
    matrix12.scale(0.8, 0.8);

    graphics
        // 影
        .beginFill(0, 0.2)
        .moveTo(11.49, 93.72)
        .cubicCurveTo(11.49, 85.855464, 32.901536, 79.48, 59.314, 79.48)
        .cubicCurveTo(85.726464, 79.48, 107.138, 85.855464, 107.138, 93.72)
        .cubicCurveTo(107.138, 101.584536, 85.726464, 107.96, 59.314, 107.96)
        .cubicCurveTo(32.901536, 107.96, 11.49, 101.584536, 11.49, 93.72)
        .endFill()
        // スライム
        .beginFill(colorObject.horn)
        .moveTo(50.08, 10.93)
        .cubicCurveTo(63.01, 6.62, 65.04, -0.3, 69.98, 0.01)
        .cubicCurveTo(74.51, 0.3, 77.67001, 11.79, 76.8, 18.98)
        .lineTo(76.8, 18.98)
        .lineTo(50.07, 10.93)
        .lineTo(50.08, 10.93)
        .endFill()
        .beginFill(colorObject.bodyBg)
        .moveTo(114.97, 61.91)
        .cubicCurveTo(112.77, 89.8, 87.71, 100.5, 57.99, 100.55)
        .cubicCurveTo(28.27, 100.5, 3.21, 89.81001, 1.01, 61.91)
        .cubicCurveTo(-1.29, 34.11, 24.19, 8.81, 57.99, 8.83)
        .cubicCurveTo(91.79, 8.81, 117.27, 34.11, 114.97, 61.91)
        .endFill()
        .beginFill(colorObject.body)
        .moveTo(115.83, 64.72)
        .cubicCurveTo(113.59, 92.61, 88.16, 103.22, 57.99, 103.27)
        .cubicCurveTo(27.82, 103.22, 2.39, 92.61, 0.15, 64.72)
        .cubicCurveTo(-2.19, 36.93, 23.67, 11.53, 57.99, 11.55)
        .cubicCurveTo(92.3, 11.53, 118.17, 36.92, 115.83, 64.72)
        .endFill()
        .beginGradientFill(
            "radial",
            colorObject.bodyGradient,
            [0.7, 0.68, 0.62, 0.51, 0.37, 0.19, 0],
            [0, 30, 68, 114, 160, 209, 255],
            matrix1
        )
        .moveTo(110.98, 59.51)
        .cubicCurveTo(109.13, 84.78, 85.79, 94.56, 57.99, 94.6)
        .cubicCurveTo(30.19, 94.56, 6.85, 84.78, 5, 59.51)
        .cubicCurveTo(3.07, 34.32, 26.77, 11.53, 57.99, 11.55)
        .cubicCurveTo(89.21, 11.53, 112.91, 34.32, 110.98, 59.51)
        .endFill()
        .beginGradientFill(
            "radial",
            [0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF],
            [0.70, 0.46, 0.32, 0.20, 0.11, 0.05, 0.01, 0.00],
            [0, 54, 92, 128, 163, 196, 227, 255],
            matrix2
        )
        .moveTo(27.98, 31.26)
        .cubicCurveTo(27.67, 35.38, 23.1, 39.86, 17.78, 41.36)
        .cubicCurveTo(12.47, 42.86, 8.33, 40.8, 8.52, 36.68)
        .cubicCurveTo(8.71, 32.56, 13.25, 27.93, 18.68, 26.44)
        .cubicCurveTo(24.11, 24.95, 28.28, 27.15, 27.98, 31.26)
        .endFill()
        .beginGradientFill(
            "radial",
            [0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF],
            [1, 0.65, 0.45, 0.29, 0.16, 0.07, 0.02, 0],
            [0, 54, 92, 128, 163, 196, 227, 255],
            matrix3
        )
        .moveTo(65.79, 32.08)
        .cubicCurveTo(63.96, 34.48, 59.37, 35.41, 55.51, 34.21)
        .cubicCurveTo(51.65, 33.01, 49.94, 30.1, 51.7, 27.65)
        .cubicCurveTo(53.46, 25.2, 58.08, 24.17, 62.01, 25.42)
        .cubicCurveTo(65.93, 26.67, 67.62, 29.68, 65.79, 32.08)
        .endFill()
        .beginGradientFill(
            "radial",
            [0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF],
            [0.70, 0.46, 0.32, 0.20, 0.11, 0.05, 0.01, 0.00],
            [0, 54, 92, 128, 163, 196, 227, 255],
            matrix11
        )
        .moveTo(87.58, 31.94)
        .cubicCurveTo(87.88, 36.06, 92.45, 40.55, 97.77, 42.05)
        .cubicCurveTo(103.08, 43.56, 107.22, 41.5, 107.03001, 37.38)
        .cubicCurveTo(106.84, 33.26, 102.31001, 28.63, 96.88, 27.13)
        .cubicCurveTo(91.45, 25.63, 87.28001, 27.83, 87.58, 31.94)
        .endFill()
        .beginFill(colorObject.openMouthBg)
        .moveTo(61.73, 35.4)
        .cubicCurveTo(60.09, 35.88, 56.98, 35.88, 55.45, 35.4)
        .cubicCurveTo(32.26, 29.61, 8.85, 42.03, 10.04, 64.10001)
        .cubicCurveTo(10.54, 74.31001, 17.25, 99.21001, 57.86, 99.21001)
        .cubicCurveTo(98.47, 99.21001, 106.62, 74.52, 107.13, 64.10001)
        .cubicCurveTo(108.33, 42.03001, 84.91, 29.61, 61.73, 35.4)
        .endFill()
        .beginGradientFill(
            "linear",
            [0x4C002D, 0x4F002D, 0x58002D, 0x68002D, 0x6A002D, 0x8F002D],
            [1, 1, 1, 1, 1, 1],
            [0, 79, 137, 191, 193, 255],
            matrix4
        )
        .moveTo(61.58, 37.64)
        .cubicCurveTo(60.01, 38.11, 57.05, 38.11, 55.6, 37.64)
        .cubicCurveTo(33.5, 32, 11.18, 44.09, 12.32, 65.6)
        .cubicCurveTo(12.8, 75.61, 35.55, 80.63, 58.37, 80.66)
        .cubicCurveTo(81.34, 80.68999, 104.37, 75.67, 104.85001, 65.6)
        .cubicCurveTo(105.99001, 44.1, 83.67001, 32, 61.58, 37.64)
        .endFill()
        .beginGradientFill(
            "radial",
            // [0, 0xff0000], [1,1],[0, 255],
            [0xE03D43, 0xC72934, 0xBE2530, 0xA61C27, 0x9e1924],
            [1, 1, 1, 1, 1],
            [0, 127, 168, 234, 255],
            matrix12
        )
        .moveTo(12.32, 65.59)
        .cubicCurveTo(13.28, 85.67, 30.71, 99.20999, 58.59, 99.20999)
        .cubicCurveTo(86.47, 99.20999, 103.9, 85.67999, 104.86, 65.59)
        .cubicCurveTo(104.86, 65.53999, 104.86, 65.49, 104.86, 65.42999)
        .cubicCurveTo(105.26, 57.16999, 99.25, 50.80999, 91.46, 47.59999)
        .cubicCurveTo(84.07, 44.55999, 72.49, 44.89999, 62.31, 47.00999)
        .cubicCurveTo(61.07, 47.14999, 59.83, 47.22999, 58.58, 47.24999)
        .cubicCurveTo(57.33, 47.21999, 56.09, 47.14999, 54.85, 47.00999)
        .cubicCurveTo(44.68, 44.89999, 34.18, 44.04999, 25.7, 47.59999)
        .cubicCurveTo(17.93, 50.84999, 11.9, 57.15999, 12.3, 65.42999)
        .cubicCurveTo(12.3, 65.48, 12.3, 65.52999, 12.32, 65.59)
        .endFill()
        .beginFill(0xC9FFFF)
        .moveTo(52.24, 23.91)
        .lineTo(24.93, 16.99)
        .cubicCurveTo(28.3, 9.82, 35.88, 6.04, 42.96, 6.69)
        .cubicCurveTo(51.09, 7.43, 55.03, 15.51, 52.24, 23.91)
        .endFill()
        .beginFill(colorObject.eyeBg)
        .moveTo(51.74, 24.75)
        .cubicCurveTo(49.06, 34, 39.45, 36.37, 32.68, 34.91)
        .cubicCurveTo(25.03, 33.26, 21.26, 26.13, 24, 18.99)
        .cubicCurveTo(26.73, 11.84, 35.16, 7.34, 42.82, 8.93)
        .cubicCurveTo(50.48, 10.52, 53.88, 17.35, 51.74, 24.75)
        .endFill()
        .beginGradientFill(
            "linear",
            [0xFFFFFF, 0xFFFFFF, 0xE7E7EA, 0xCCCDD3, 0xCFD0D6, 0xDBDBE0, 0xEDEEF0, 0xFFFFFF],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 71, 137, 201, 216, 232, 244, 255],
            matrix5
        )
        .moveTo(52.24, 23.91)
        .cubicCurveTo(49.56, 33.16, 40.19, 35.43, 33.42, 33.97)
        .cubicCurveTo(25.77, 32.32, 21.77, 25.29, 24.5, 18.15)
        .cubicCurveTo(27.23, 11, 35.66, 6.5, 43.32, 8.09)
        .cubicCurveTo(50.98, 9.68, 54.38, 16.51, 52.24, 23.91)
        .endFill()
        .beginFill(colorObject.eyeball)
        .moveTo(52, 22.05)
        .cubicCurveTo(51.96, 27.77, 47.06, 32.6, 41.06, 32.83)
        .cubicCurveTo(35.06, 33.06, 30.23, 28.61, 30.28, 22.88)
        .cubicCurveTo(30.32, 17.16, 35.22, 12.33, 41.22, 12.1)
        .cubicCurveTo(47.22, 11.87, 52.05, 16.32, 52, 22.05)
        .endFill()
        .beginGradientFill(
            "radial",
            colorObject.eyeGradient,
            [1, 0.62, 0.18, 0],
            [0, 51, 163, 255],
            matrix6
        )
        .moveTo(47.6, 24.41)
        .cubicCurveTo(47.53, 28.49, 43.96, 31.95, 39.61, 32.15)
        .cubicCurveTo(35.27, 32.35, 31.8, 29.21, 31.86, 25.13)
        .cubicCurveTo(31.93, 21.05, 35.5, 17.59, 39.85, 17.39)
        .cubicCurveTo(44.2, 17.19, 47.66, 20.33, 47.6, 24.41)
        .endFill()
        .beginGradientFill(
            "linear",
            colorObject.eyes,
            [1, 1],
            [0, 255],
            matrix7
        )
        .moveTo(34.36, 22.11)
        .cubicCurveTo(34.36, 18.20535, 37.62384, 15.04, 41.65, 15.04)
        .cubicCurveTo(45.67616, 15.04, 48.94, 18.20535, 48.94, 22.11)
        .cubicCurveTo(48.94, 26.01465, 45.67616, 29.18, 41.65, 29.18)
        .cubicCurveTo(37.62384, 29.18, 34.36, 26.01465, 34.36, 22.11)
        .endFill()
        .beginFill(0xffffff)
        .moveTo(40.82, 17.49)
        .cubicCurveTo(40.78, 19.08, 39.37, 20.44, 37.66, 20.52)
        .cubicCurveTo(35.95, 20.6, 34.59, 19.39, 34.63, 17.8)
        .cubicCurveTo(34.67, 16.21, 36.08, 14.85, 37.79, 14.77)
        .cubicCurveTo(39.5, 14.68, 40.86, 15.9, 40.82, 17.49)
        .endFill()
        .beginFill(0xC9FFFF)
        .moveTo(63.65, 23.91)
        .lineTo(90.96, 16.99)
        .cubicCurveTo(87.59, 9.82, 80.01, 6.04, 72.93, 6.69)
        .cubicCurveTo(64.8, 7.43, 60.86, 15.51, 63.65, 23.91)
        .endFill()
        .beginFill(colorObject.eyeBg)
        .moveTo(64.15, 24.75)
        .cubicCurveTo(66.83, 34, 76.44, 36.37, 83.21, 34.91)
        .cubicCurveTo(90.86, 33.26, 94.63, 26.13, 91.89, 18.99)
        .cubicCurveTo(89.16, 11.84, 80.73, 7.34, 73.07, 8.93)
        .cubicCurveTo(65.41, 10.52, 62.01, 17.35, 64.15, 24.75)
        .endFill()
        .beginGradientFill(
            "linear",
            [0xFFFFFF, 0xFFFFFF, 0xE7E7EA, 0xCCCDD3, 0xCFD0D6, 0xDBDBE0, 0xEDEEF0, 0xFFFFFF],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 71, 137, 201, 216, 232, 244, 255],
            matrix8
        )
        .moveTo(63.65, 23.91)
        .cubicCurveTo(66.33, 33.16, 75.7, 35.43, 82.47, 33.97)
        .cubicCurveTo(90.12, 32.32, 94.12, 25.29, 91.39, 18.15)
        .cubicCurveTo(88.66, 11, 80.23, 6.5, 72.57, 8.09)
        .cubicCurveTo(64.91, 9.68, 61.51, 16.51, 63.65, 23.91)
        .endFill()
        .beginFill(colorObject.eyeball)
        .moveTo(63.88, 22.05)
        .cubicCurveTo(63.92, 27.77, 68.82, 32.6, 74.82, 32.83)
        .cubicCurveTo(80.82, 33.06, 85.65, 28.61, 85.6, 22.88)
        .cubicCurveTo(85.56, 17.16, 80.66, 12.33, 74.66, 12.1)
        .cubicCurveTo(68.66, 11.87, 63.82999, 16.32, 63.88, 22.05)
        .endFill()
        .beginGradientFill(
            "radial",
            colorObject.eyeGradient,
            [1, 0.62, 0.18, 0],
            [0, 51, 163, 255],
            matrix9
        )
        .moveTo(68.28, 24.41)
        .cubicCurveTo(68.35, 28.49, 71.92, 31.95, 76.27, 32.15)
        .cubicCurveTo(80.61, 32.35, 84.07999, 29.21, 84.02, 25.13)
        .cubicCurveTo(83.96, 21.05, 80.38, 17.59, 76.03, 17.39)
        .cubicCurveTo(71.69, 17.19, 68.22, 20.33, 68.28, 24.41)
        .endFill()
        .beginGradientFill(
            "linear",
            colorObject.eyes,
            [1, 1],
            [0, 255],
            matrix10
        )
        .moveTo(67.17, 22.11)
        .cubicCurveTo(67.17, 18.08385, 70.33534, 14.82, 74.24, 14.82)
        .cubicCurveTo(78.14465, 14.82, 81.31, 18.08385, 81.31, 22.11)
        .cubicCurveTo(81.31, 26.13616, 78.14465, 29.4, 74.24, 29.4)
        .cubicCurveTo(70.33534, 29.4, 67.17, 26.13616, 67.17, 22.11)
        .endFill()
        .beginFill(0xffffff)
        .moveTo(72.95, 17.49)
        .cubicCurveTo(72.91, 19.08, 71.5, 20.44, 69.78999, 20.52)
        .cubicCurveTo(68.07999, 20.6, 66.71999, 19.39, 66.75999, 17.8)
        .cubicCurveTo(66.8, 16.21, 68.20999, 14.85, 69.92, 14.77)
        .cubicCurveTo(71.63, 14.69, 72.99, 15.9, 72.95, 17.49)
        .endFill();
};
