# 하루약통

먹은 약은 뚜껑을 닫으세요. 먹었는지 헷갈리지 않게 돕는 우리 집 약통입니다.

https://leeyoy1.github.io/haru-yaktong/

- 가입이 없습니다. 넣은 약과 먹은 기록은 쓰는 사람의 브라우저에만 남습니다.
- 약 먹은 것을 스스로 표시해 두는 도구입니다. 진료나 복약지도를 대신하지 않습니다.

## 출처
- 약 이름과 바코드: 건강보험심사평가원 「약가마스터 의약품표준코드」(2026-11-30 기준), [공공데이터포털](https://www.data.go.kr/data/15067462/fileData.do), 공공누리 제1유형(출처표시). 한약재, 원료의약품, 수출용, 취소된 지 오래된 약을 빼고 찾기 쉽게 다듬었습니다.
- 알약 사진: 식품의약품안전처, 약학정보원. 두 곳 모두 출처를 적으면 써도 된다고 확인받아, 바탕을 지우고 알약만 오려 넣었습니다. 이 사진을 다시 쓰려면 두 곳에 따로 확인해 주세요.
- 알약의 모양과 색, 쉬운 설명: 식품의약품안전처 「[의약품 낱알식별 정보](https://www.data.go.kr/data/15057639/openapi.do)」와 「[의약품개요정보(e약은요)](https://www.data.go.kr/data/15075057/openapi.do)」, 공공데이터포털(2026-12-30에 받음). 설명은 고치지 않고 그대로 싣습니다.
- 처방약의 주의와 설명: 식품의약품안전처 「[의약품 제품 허가정보](https://www.data.go.kr/data/15095677/openapi.do)」와 「[의약품안전사용서비스(DUR) 품목정보](https://www.data.go.kr/data/15059486/openapi.do)」, 공공데이터포털(2026-12-30에 받음). 글은 고치지 않고 일부만 싣습니다. 주의 그림은 그 글과 분류에 나온 것을 골라 붙인 것이라 빠진 주의가 있을 수 있습니다.
- 바코드 읽기: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9, MIT (`vendor/zxing/LICENSE`)
- 약봉투와 처방전 사진 속 글자 읽기(출처 전문은 `vendor/ocr-2/NOTICE.txt`): 글자 찾기 [PP-OCRv5](https://github.com/PaddlePaddle/PaddleOCR) mobile det, Apache 2.0. 글자 읽기 [Qota-OCR](https://huggingface.co/atonlee/Qota-OCR), Apache 2.0, AI-Hub(www.aihub.or.kr) 자료로 학습한 모델. [onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT. 사진은 휴대폰 안에서만 읽고 보내거나 저장하지 않습니다.
- 글꼴: 주아, SIL OFL 1.1 (`jua-OFL.txt`)
