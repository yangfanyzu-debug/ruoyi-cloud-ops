-- 在已有文档中心菜单的 RuoYi 数据库增加「维保项目」。
-- 新菜单沿用「文档审核」的角色可见范围。
SET NAMES utf8mb4;

SET @dc_parent_id = (
  SELECT menu_id FROM sys_menu WHERE parent_id = 0 AND path = 'document-center' LIMIT 1
);

INSERT INTO sys_menu (
  menu_name, parent_id, order_num, path, component, query, route_name,
  is_frame, is_cache, menu_type, visible, status, perms, icon,
  create_by, create_time, update_by, update_time, remark
)
SELECT '维保项目', @dc_parent_id, 0, 'maintenance', 'document-center/maintenance/index', '', 'DocumentCenterMaintenance',
  1, 0, 'C', '0', '0', 'document:center:maintenance', 'list',
  'admin', SYSDATE(), '', NULL, '维保项目、项目文档和定期巡检'
WHERE @dc_parent_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM sys_menu WHERE parent_id = @dc_parent_id AND path = 'maintenance'
);

INSERT IGNORE INTO sys_role_menu (role_id, menu_id)
SELECT role_menu.role_id, maintenance.menu_id
FROM sys_role_menu role_menu
JOIN sys_menu review ON review.menu_id = role_menu.menu_id
  AND review.parent_id = @dc_parent_id AND review.path = 'review'
JOIN sys_menu maintenance ON maintenance.parent_id = @dc_parent_id AND maintenance.path = 'maintenance';
