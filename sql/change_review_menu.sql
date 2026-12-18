-- 在 RuoYi 库中经批准后执行。仅登记本功能菜单及权限点，不自动授权现有角色。
SET NAMES utf8mb4;
START TRANSACTION;
INSERT INTO sys_menu (menu_name,parent_id,order_num,path,component,menu_type,visible,status,perms,icon,is_frame,is_cache,create_by,create_time)
SELECT '变更文档审核中心',0,76,'change-review','Layout','M','0','0','','documentation',1,0,'admin',NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=0 AND path='change-review');
SET @crr_parent=(SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='change-review' LIMIT 1);
INSERT INTO sys_menu (menu_name,parent_id,order_num,path,component,menu_type,visible,status,perms,icon,is_frame,is_cache,create_by,create_time)
SELECT '变更文档管理',@crr_parent,1,'orders','change-review/orders','C','0','0','change:review:list','documentation',1,0,'admin',NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@crr_parent AND path='orders');
INSERT INTO sys_menu (menu_name,parent_id,order_num,path,component,menu_type,visible,status,perms,icon,is_frame,is_cache,create_by,create_time)
SELECT 'AI审核配置管理',@crr_parent,2,'config','change-review/config','C','0','0','change:config:read','edit',1,0,'admin',NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@crr_parent AND path='config');
SET @crr_orders=(SELECT menu_id FROM sys_menu WHERE parent_id=@crr_parent AND path='orders' LIMIT 1);
SET @crr_config=(SELECT menu_id FROM sys_menu WHERE parent_id=@crr_parent AND path='config' LIMIT 1);
INSERT INTO sys_menu (menu_name,parent_id,order_num,path,menu_type,visible,status,perms,is_frame,is_cache,create_by,create_time)
SELECT p.title,IF(p.scope='config',@crr_config,@crr_orders),p.position,'','F','0','0',p.permission,1,0,'admin',NOW()
FROM (
 SELECT '下载原文' AS title,'orders' AS scope,1 AS position,'change:review:download' AS permission
 UNION ALL SELECT 'Agent对话','orders',2,'change:review:chat'
 UNION ALL SELECT '重新审核','orders',3,'change:review:retry'
 UNION ALL SELECT '人工确认通过','orders',4,'change:review:confirm'
 UNION ALL SELECT '维护审核配置','config',1,'change:config:write'
) p WHERE NOT EXISTS (SELECT 1 FROM sys_menu m WHERE m.perms=p.permission);
COMMIT;
