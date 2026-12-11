# Diagram capability matrix
Renderer dependency is locked to Mermaid 11.17.2. Header recognition is descriptive, not proof of renderer support for a particular statement. Visual editing is available only for the strict grammar of the corresponding adapter. Opening, previewing and switching views do not rewrite source. Unknown syntax stays editable in Source / Preview, subject to the local renderer security gate.

| Family | Visual subset | Protected / deferred examples |
|---|---|---|
| Flowchart | 13 shapes, links, explicit nested groups, safe hex styles/classes, plain comments, layout memory; Advanced Design: node size, group minima, per-edge route/port/style, annotations, grid | Implicit membership, unsupported shapes/styles, arbitrary directives; ELK, guaranteed obstacle avoidance, arbitrary free group resizing and advanced direct-manipulation acceptance deferred |
| Sequence | Explicit participants, messages, bounded fragments | Implicit participants, notes, activation, advanced arrows |
| Class | Explicit classes, fields/methods, relationships | Generics, namespaces, complex members |
| ER | Explicit entities, attributes/keys, cardinalities | Implicit entities, subgraphs, advanced syntax |
| State | Explicit states, aliases, local transitions and composites | Cross-scope, notes, choice/fork/join |
| Mindmap | Bounded single-root tree, five shapes | Icons, styles, duplicate identities |
| Gantt | ISO dates, explicit sections/tasks, earlier-task dependency | Complex date directives, implicit tasks |
| Kanban | Explicit columns and cards | Metadata, complex nesting |
| Architecture | Explicit groups, services, junctions, built-in icons, links | Custom icon packs, group-edge syntax |
| Block | Columns, labeled blocks, spans, spaces, links | Composite blocks, advanced shapes/styles |
| Pie | Title, showData, positive slices | Custom config |
| XY | Categorical axis, numeric y-range, bar/line | Labeled points, other axis forms |
| Radar | Plain axes, named curves, min/max | Aliases, key-value curves, additional options |
| Sankey | Positive acyclic unquoted flows | Quoted CSV, cycles |
| Quadrant | Axis/quadrant labels, normalized points | Styles and advanced directives |
| Journey | Sections, tasks, scores, actors | Implicit sections, directives |
| Timeline | Ordered sections, periods and events, continuations | HTML, mixed grouped/ungrouped, advanced directives |
| Git graph | Ordered commits, branches, checkout, merge, commit ID/type/tag | Cherry-pick, merge attributes, arbitrary directives |
| Packet | Contiguous explicit bit ranges and labels | Relative lengths, styles, gaps |
| Treemap | Quoted hierarchical sections and positive leaves | Styles, tabs, empty sections |
| Requirement | Explicit requirement and element fields, typed links | Reverse links, styles, directives |
| C4 | Flat Context/Container/Component declarations and relationships | Nested boundaries, dynamic/deployment, custom styles |
| Wardley | Anchors, components, normalized coordinates, dependencies | Pipelines, decorators, custom stages |
| Venn | Bare IDs, sets, overlaps, optional labels and sizes | Nested text and styles |
| Ishikawa | Plain problem, categories, one level of causes | Deeper nesting and custom syntax |
| Event modeling | Explicit numbered UI/command/event frames | Data blocks, reset frames, explicit references |
| Railroad | EBNF rules of quoted literal alternatives | Other notations, repetition, grouping, references |
| Swimlane | Explicit flat lanes, quoted rectangles, plain handoffs | Nested groups, advanced shapes/styles, labels |

Evidence: all 28 bounded editor families passed full CI run 48514278534 (including six beta-family fixtures and decoded previews). QP-03 full CI passed in run 48514557072; actual DSH/mobile still not run. Real DSH, Better Sidebar and actual mobile acceptance remain pending. No visual-diff baselines or stable release claim.

Release gate: ED-05 and SD-06 remain partial. All shipped visual adapters need per-kind fixtures, successful CI, and real-host smoke. All current registry families have bounded adapters; advanced syntax remains protected. See ACCEPTANCE.md for release gates.
