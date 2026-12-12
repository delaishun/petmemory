// app/utils/oss-crop.ts

/**
 * 阿里云 OSS 图片处理工具（纯函数，不依赖项目）
 *
 * 文档：https://help.aliyun.com/zh/oss/developer-reference/image-processing
 *
 * 生成的处理命令通过 x-oss-process 参数传给 OSS：
 *   https://img.petmemory.me/pet_photos/xxx.webp?x-oss-process=image/crop,center,200,200
 *
 * 注意：本项目 <OssImg> 组件用的是 image_process（下划线），
 * 但 OSS 标准协议是 x-oss-process。两者等价：
 *   x-oss-process=image/crop,center,200,200
 *   x-oss-process=image/resize,w_800
 */

const OSS_PROCESS_PARAM = 'x-oss-process='
const URL_PARAM_SEP = '?'
const EXISTING_PARAM_SEP = '&'

/**
 * 从中心裁剪方形图片
 *
 * @param url  原图 URL（可以是 null/undefined/空串，会返回空串）
 * @param size 输出方形边长（px），默认 200
 */
export function cropCenter(
  url: string | null | undefined,
  size = 200,
): string {
  if (!url) return ''

  const command = `image/crop,center,${size},${size}`
  return appendOssCommand(url, command)
}

/**
 * 等比缩放到指定宽度（保持原图比例，不裁剪）
 */
export function resizeWidth(
  url: string | null | undefined,
  width = 800,
): string {
  if (!url) return ''

  const command = `image/resize,w_${width}`
  return appendOssCommand(url, command)
}

/**
 * 等比缩放到指定高度
 */
export function resizeHeight(
  url: string | null | undefined,
  height = 600,
): string {
  if (!url) return ''

  const command = `image/resize,h_${height}`
  return appendOssCommand(url, command)
}

function appendOssCommand(url: string, command: string): string {
  // 已经有 x-oss-process → 用逗号追加到处理链
  if (url.includes(OSS_PROCESS_PARAM)) {
    return `${url},${command}`
  }

  // 已经有 ? 但不是 x-oss-process → 用 & 追加
  if (url.includes(URL_PARAM_SEP)) {
    return `${url}${EXISTING_PARAM_SEP}${OSS_PROCESS_PARAM}${command}`
  }

  // 纯 URL → 用 ? 开头
  return `${url}${URL_PARAM_SEP}${OSS_PROCESS_PARAM}${command}`
}