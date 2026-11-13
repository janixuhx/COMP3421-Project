# 这份包是什么

这是我的部分（后端 + 数据库 + 测试 + 文档 + 演示脚本），**不含任何前端文件**。

放进提交包时，把 `source/` 里的 `server/ database/ tests/ package.json
package-lock.json .env.example .gitignore uploads/` 直接放到
`COMP3421_Project_<GroupID>/source/` 下即可，前端由队友放在 `source/client/`。

## 跑起来

```bash
cd source
npm install
npm run db:seed
npm start          # http://localhost:3000
npm test           # 35 tests
```

演示：另开一个终端 `node demo/api-walkthrough.mjs`。

页面（`source/client/`）不存在时，`http://localhost:3000/` 返回 404 属正常，
接口都在 `/api/` 下，例如 `/api/health`、`/api/listings?course_code=COMP3421`。
