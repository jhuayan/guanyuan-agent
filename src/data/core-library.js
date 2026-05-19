export const CORE_LIBRARY_PROFILES = {
  liuyaoInterpretation: {
    id: "liuyao-interpretation-v1",
    name: "六爻核心解读库",
    description: "优先命中六爻规则、王虎应实战与古筮真诠体系，减少杂音资料先入场。",
    entries: [
      { filename: "《古筮真诠》总论篇-20220410-终版.doc", role: "framework", boost: 24 },
      { filename: "《古筮真诠》易理篇-20220410-终版.doc", role: "framework", boost: 24 },
      { filename: "古筮真诠.doc", role: "framework", boost: 20 },
      { filename: "六爻总论.pdf", role: "basics", boost: 22 },
      { filename: "六爻装卦断卦手册.md", role: "handbook", boost: 26 },
      { filename: "六爻初级知识.txt", role: "basics", boost: 18 },
      { filename: "六爻知识点总结.pdf", role: "basics", boost: 18 },
      { filename: "六爻分类占验技法王虎应.doc", role: "rules", boost: 22 },
      { filename: "六爻分类预测断语（王虎应）.txt", role: "rules", boost: 22 },
      { filename: "六爻卦象解密王虎应.pdf", role: "rules", boost: 20 },
      { filename: "六爻疑惑指迷（王虎应）.pdf", role: "cases", boost: 20 },
      { filename: "六爻趋避初探 王虎应.pdf", role: "cases", boost: 20 },
      { filename: "初学六爻预测王虎应1.pdf", role: "cases", boost: 18 },
      { filename: "王虎应-六爻的技法与运用（整理）.txt", role: "rules", boost: 22 },
      { filename: "王虎应-理象思维篇.txt", role: "thinking", boost: 20 },
      { filename: "王虎应老师问答录.doc", role: "qa", boost: 18 },
      { filename: "王虎应－六爻卦例说真（整理）.doc", role: "cases", boost: 20 },
      { filename: "王虎应增删卜易评释（整理）.txt", role: "commentary", boost: 18 },
      { filename: "朱辰彬-第二期摇钱古易函授应用班教材.pdf", role: "framework", boost: 18 },
      { filename: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf", role: "cases", boost: 18 },
      { filename: "深海讲义~朱辰彬弟子.docx", role: "cases", boost: 16 },
    ],
  },
};

export function getCoreLibraryProfile(profileId = "liuyaoInterpretation") {
  return CORE_LIBRARY_PROFILES[profileId] || CORE_LIBRARY_PROFILES.liuyaoInterpretation;
}

export function selectCoreLibraryProfile() {
  return getCoreLibraryProfile();
}

export function normalizeLibraryFilename(filename) {
  return String(filename || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function matchCoreLibraryEntry(filename, profile = getCoreLibraryProfile()) {
  const normalized = normalizeLibraryFilename(filename);
  return profile.entries.find((entry) => normalizeLibraryFilename(entry.filename) === normalized) || null;
}

export function isCoreLibraryFilename(filename, profile = getCoreLibraryProfile()) {
  return Boolean(matchCoreLibraryEntry(filename, profile));
}
