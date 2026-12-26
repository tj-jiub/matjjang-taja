# 내려받는 양을 줄인다: python scripts/lite.py <원본 public 폴더> <결과 public 폴더>
import sys, os, cv2
src, dst = sys.argv[1:3]
def jpg(p, size, q):
    im = cv2.imread(os.path.join(src, p)); im = cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(dst, p), im, [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
for n in ('diff', 'nor', 'arm'): jpg(f'textures/concrete_floor_02/{n}.jpg', 512, 82)
jpg('textures/cotton_jersey/nor.jpg', 512, 84)
h = cv2.imread(os.path.join(src, 'hdri/gym_01_1k.hdr'), cv2.IMREAD_UNCHANGED)
cv2.imwrite(os.path.join(dst, 'hdri/gym_01_1k.hdr'), cv2.resize(h, (512, 256), interpolation=cv2.INTER_AREA))
