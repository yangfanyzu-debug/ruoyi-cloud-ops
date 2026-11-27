-- 文档中心菜单接入脚本
-- 在 RuoYi `ry-cloud` 数据库执行。创建「文档中心」目录，下挂「文档审核」「模型配置」，并授权给所有正常角色。
-- 接口本身不做鉴权，权限点仅用于菜单可见性与后续扩展。

SET NAMES utf8mb4;

SET @dc_parent_path = 'document-center';

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT
  '文档中心', 0, 77, @dc_parent_path, 'Layout', '', 'DocumentCenter',
  1, 0, 'M', '0', '0', '', 'documentation',
  'admin', SYSDATE(), '', NULL, '文档中心目录'
WHERE NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE parent_id = 0 AND path = @dc_parent_path
);

SET @dc_parent_id = (
  SELECT menu_id FROM sys_menu
  WHERE parent_id = 0 AND path = @dc_parent_path
  LIMIT 1
);

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT
  '文档审核', @dc_parent_id, 1, 'review', 'document-center/review', '', 'DocumentCenterReview',
  1, 0, 'C', '0', '0', 'document:center:review', 'documentation',
  'admin', SYSDATE(), '', NULL, '上传文档、编辑审核提示词并执行AI审核'
WHERE NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE parent_id = @dc_parent_id AND path = 'review'
);

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT
  '模型配置', @dc_parent_id, 2, 'model', 'document-center/model', '', 'DocumentCenterModel',
  1, 0, 'C', '0', '0', 'document:center:model', 'edit',
  'admin', SYSDATE(), '', NULL, '配置多个大模型接入点，支持故障切换'
WHERE NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE parent_id = @dc_parent_id AND path = 'model'
);

SET @dc_review_id = (
  SELECT menu_id FROM sys_menu
  WHERE parent_id = @dc_parent_id AND path = 'review'
  LIMIT 1
);

SET @dc_model_id = (
  SELECT menu_id FROM sys_menu
  WHERE parent_id = @dc_parent_id AND path = 'model'
  LIMIT 1
);

INSERT IGNORE INTO sys_role_menu (role_id, menu_id)
SELECT r.role_id, m.menu_id
FROM sys_role r
JOIN sys_menu m ON m.menu_id IN (@dc_parent_id, @dc_review_id, @dc_model_id)
WHERE r.status = '0';
