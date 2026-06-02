import { includedIssues } from "./issue-stats";

const PROBLEM_TYPE_ORDER = [
  "水量异常不解码",
  "翻拍",
  "随意估数",
  "错抄/误读",
  "长期不开账",
  "有表未验",
  "合规性排查",
  "其他",
];

const getProblemTypeIndex = (pt: string) => {
  const idx = PROBLEM_TYPE_ORDER.indexOf(pt);
  return idx >= 0 ? idx : PROBLEM_TYPE_ORDER.length;
};

export const typicalCases = includedIssues
  .filter((issue) => issue.isTypicalCase)
  .sort((a, b) => {
    const ao = a.displayOrder || 999;
    const bo = b.displayOrder || 999;
    if (ao !== bo) return ao - bo;
    const ati = getProblemTypeIndex(a.problemType);
    const bti = getProblemTypeIndex(b.problemType);
    if (ati !== bti) return ati - bti;
    if (a.reviewDate && b.reviewDate) return String(b.reviewDate).localeCompare(String(a.reviewDate));
    if (a.reviewDate) return -1;
    if (b.reviewDate) return 1;
    return (b.waterVolume || 0) - (a.waterVolume || 0);
  });

export const CASES_PER_PAGE = 6;
export const typicalCasePages: (typeof typicalCases)[] = [];
for (let i = 0; i < typicalCases.length; i += CASES_PER_PAGE) {
  typicalCasePages.push(typicalCases.slice(i, i + CASES_PER_PAGE));
}
