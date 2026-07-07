export function sanitizeUrl(rawUrl: string) {
  const url = new URL(rawUrl);
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function buildUploadDisclosure(sanitizedUrl: string) {
  return `将上传 ${sanitizedUrl} 的性能数据和当前视口截图到云端进行分析。登录后页面可能包含敏感信息，请确认当前页面适合上传。`;
}
