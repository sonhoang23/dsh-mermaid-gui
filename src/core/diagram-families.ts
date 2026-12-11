
import {DIAGRAMS} from './diagram-registry'
import type {DiagramKind} from './diagram-registry'
type Kind=Exclude<DiagramKind,'unknown'>
export const FAMILY_GROUPS=['Process','Software','Planning','Data','Strategy'] as const
type Group=typeof FAMILY_GROUPS[number]
const INFO:Record<Kind,[Group,string,string]>={
 flowchart:['Process','Map steps, decisions and branches.','Mô tả quy trình, quyết định và nhánh.'],
 sequence:['Software','Show messages between participants in order.','Mô tả thứ tự tương tác giữa các đối tượng.'],
 class:['Software','Model classes, members and relationships.','Mô hình lớp, thuộc tính và quan hệ.'],
 er:['Software','Model entities and database relationships.','Mô hình thực thể và quan hệ dữ liệu.'],
 state:['Software','Show states and transitions.','Mô tả trạng thái và chuyển tiếp.'],
 mindmap:['Planning','Organize ideas in a hierarchy.','Sắp xếp ý tưởng theo cây phân cấp.'],
 gantt:['Planning','Plan tasks and schedules over time.','Lập lịch công việc theo thời gian.'],
 kanban:['Planning','Track cards across workflow stages.','Theo dõi công việc theo các cột trạng thái.'],
 architecture:['Software','Describe services, groups and infrastructure.','Mô tả dịch vụ, nhóm và hạ tầng.'],
 block:['Software','Arrange components in a block layout.','Bố trí thành phần theo khối.'],
 pie:['Data','Show proportions of a whole.','Biểu diễn tỷ trọng trong tổng thể.'],
 xy:['Data','Compare numeric values on axes.','So sánh dữ liệu số theo trục.'],
 radar:['Data','Compare multiple dimensions of performance.','So sánh nhiều tiêu chí đánh giá.'],
 sankey:['Data','Show quantities flowing between stages.','Biểu diễn dòng lưu chuyển định lượng.'],
 quadrant:['Strategy','Prioritize items along two dimensions.','Phân loại ưu tiên theo hai tiêu chí.'],
 journey:['Process','Map experiences and task scores.','Mô tả hành trình trải nghiệm và điểm đánh giá.'],
 timeline:['Planning','Order milestones and events over time.','Sắp xếp mốc và sự kiện theo thời gian.'],
 gitgraph:['Software','Visualize branches, commits and merges.','Minh họa nhánh, commit và merge Git.'],
 requirement:['Software','Trace requirements to system elements.','Liên kết yêu cầu với thành phần hệ thống.'],
 c4:['Software','Describe software systems and their context.','Mô tả hệ thống phần mềm theo mô hình C4.'],
 packet:['Software','Describe bit ranges in a packet.','Mô tả các trường bit trong gói tin.'],
 treemap:['Data','Compare hierarchical allocations by area.','So sánh tỷ trọng phân cấp theo diện tích.'],
 wardley:['Strategy','Map components by visibility and evolution.','Bản đồ thành phần theo mức hiển thị và tiến hóa.'],
 venn:['Data','Show sets and their overlaps.','Biểu diễn tập hợp và phần giao nhau.'],
 ishikawa:['Strategy','Analyze causes of a problem.','Phân tích nguyên nhân của vấn đề.'],
 eventmodeling:['Process','Describe UI, commands and events in time.','Mô tả giao diện, lệnh và sự kiện theo thời gian.'],
 railroad:['Software','Visualize grammar rules.','Minh họa quy tắc cú pháp.'],
 swimlane:['Process','Show steps across roles or lanes.','Mô tả các bước theo vai trò hoặc làn.']
}
export const FAMILIES=DIAGRAMS.flatMap(d=>d.template?[{...d,template:d.template,group:INFO[d.kind][0],en:INFO[d.kind][1],vi:INFO[d.kind][2]}]:[])
export type Family=typeof FAMILIES[number]
export function familyByKind(kind:unknown){return FAMILIES.find(f=>f.kind===kind)}
export function filterFamilies(query:string,group:Group|'All',locale:'en'|'vi'){
 const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d')
 const words=normalize(query.trim()).split(/\s+/)
 return FAMILIES.filter(f=>(group==='All'||f.group===group)&&words.every(w=>normalize([f.kind,f.label,f.template.label,f.group,f[locale],f.en,f.vi].join(' ')).includes(w)))
}
