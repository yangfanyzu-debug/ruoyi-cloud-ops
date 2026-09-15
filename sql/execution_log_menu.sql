-- 执行日志菜单。仅创建菜单，不自动分配角色；执行后通过菜单/角色管理分配。
SET NAMES utf8mb4;
INSERT INTO sys_menu (menu_name,parent_id,order_num,path,component,query,route_name,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time,remark)
SELECT '告警分析',0,75,'alert-analysis',NULL,'','AlertAnalysis',1,0,'M','0','0','','chart','admin',NOW(),'告警统计分析目录'
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=0 AND path='alert-analysis');
SET @execution_log_parent = (SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='alert-analysis' LIMIT 1);
INSERT INTO sys_menu (menu_name,parent_id,order_num,path,component,query,route_name,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time,remark)
SELECT '执行日志',@execution_log_parent,3,'execution-logs','alertAnalysis/executionLogs/index','','ExecutionLogs',1,0,'C','0','0','','list','admin',NOW(),'独立执行日志页面'
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@execution_log_parent AND path='execution-logs');
