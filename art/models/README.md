# breakaleg 모델

`art/references/object`의 정면·측면·배면 시트를 보고 비율, 윤곽, 색과 주요 부품을 Blender 5.3에서 모델링했다. 아래 번호는 `Gemini_Generated_Image_39e61c4b7e0ceb2b` 뒤 괄호 안의 숫자다. 운전자는 같은 캐릭터를 그린 두 시트를 함께 참고했다.

| 시트 번호 | GLB 파일 이름 |
|---|---|
| 기본 | Coupe |
| 1 | Pickup |
| 2 | Roadster |
| 3 | Armored |
| 4 | Vector |
| 5 | Scatter |
| 6 | Rail |
| 7 | Launcher |
| 8 | 차종별 _Dashboard 4종 |
| 9, 10 | Pursuer |
| 5e4ac9c951534483 기본 | Ammo0 ~ Ammo3 |
| 5e4ac9c951534483 (1) | Station |
| 5e4ac9c951534483 (2) | Sign |
| 5e4ac9c951534483 (3) | Victorian |
| 5e4ac9c951534483 (4) | Tower |
| 5e4ac9c951534483 (5) | Barrier |

[Blender 편집 원본](../blender)은 차량 4개, 운전석 4개, 무기와 탄약을 모은 Arms, 운전자 Pursuer, 도시 소품을 모은 City로 구성된다. 게임에서는 [로더](../../src/blenderAssets.js)가 GLB 22개를 읽는다. 도시 소품은 같은 메시를 여러 위치에 배치하고, 먼 건물과 가드레일에는 간략한 형상을 쓴다.

모델을 직접 수정한 경우 같은 이름으로 GLB를 내보내고 프로젝트 루트에서 `node scripts/export-models.mjs --check`와 `npm run build`를 실행한다. `npm run models`는 제작용 파이썬 스크립트에서 Blender 원본과 GLB를 모두 다시 생성해 기존 편집 내용을 덮어쓴다. Blender 실행 경로가 다르면 BLENDER_PATH 환경 변수를 지정한다.

[원본 차량 시트](../../qa/car-refs.png) · [GLB 렌더 비교](../../qa/Fleet.png)

- 단위는 미터이고 전방은 -Z, 위쪽은 +Y다. 재질 및 정점 색상을 사용한다.
- 차체와 네 바퀴가 분리되어 있다. 각 바퀴의 회전축은 로컬 X다.
- 대시보드는 카메라 원점에 맞췄다. 권장 수직 시야각은 70도다. 조향은 Wheel 노드의 로컬 Z를 회전한다.
- 무기의 원점은 손잡이에 있다. 운전자는 사격 자세로 양쪽 다리를 분리해 게임에서 걸음을 표현한다.
- GLB에는 게임의 속도계 갱신 코드나 물리 판정이 포함되지 않는다.

