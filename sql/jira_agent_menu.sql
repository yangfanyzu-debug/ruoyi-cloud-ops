-- JIRA Agent 助手菜单接入脚本
-- 在 RuoYi `ry-cloud` 数据库执行。创建「JIRA Agent 助手」目录，下挂「助手对话」。
-- 接口本身不做鉴权（后端为独立 Python 服务，经网关/反向代理直通），权限点仅用于菜单可见性。

SET NAMES utf8mb4;

SET @ja_parent_path = 'jira-agent';

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT
  'JIRA Agent 助手', 0, 78, @ja_parent_path, 'Layout', '', 'JiraAgent',
  1, 0, 'M', '0', '0', '', 'message',
  'admin', SYSDATE(), '', NULL, 'JIRA Agent 助手目录'
WHERE NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE parent_id = 0 AND path = @ja_parent_path
);

SET @ja_parent_id = (
  SELECT menu_id FROM sys_menu
  WHERE parent_id = 0 AND path = @ja_parent_path
  LIMIT 1
);

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT
  '助手对话', @ja_parent_id, 1, 'chat', 'jira-agent/chat', '', 'JiraAgentChat',
  1, 0, 'C', '0', '0', 'jira:agent:chat', 'message',
  'admin', SYSDATE(), '', NULL, '与 JIRA Agent 对话：查询、创建、更新、评论、指派与状态流转'
WHERE NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE parent_id = @ja_parent_id AND path = 'chat'
);

SET @ja_chat_id = (
  SELECT menu_id FROM sys_menu
  WHERE parent_id = @ja_parent_id AND path = 'chat'
  LIMIT 1
);

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT
  '确认写操作', @ja_chat_id, 1, '', '', '', '',
  1, 0, 'F', '0', '0', 'jira:agent:operation:confirm', '',
  'admin', SYSDATE(), '', NULL, '确认执行 Jira 写操作'
WHERE NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE perms = 'jira:agent:operation:confirm'
);
