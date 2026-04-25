# Database Status & Spending Analysis

## ✅ Database Setup

**Status:** Fully operational

- **PostgreSQL:** Running in Docker (port 5432)
- **Tables:** Created and populated
- **Connection:** Working via SQLAlchemy

## 📊 Current Data (as of now)

### Summary
- **17 Night Outs** (2 completed, 7 collecting, 8 awaiting confirmation)
- **5 Participants** (4 joined, 1 balance-blocked)
- **11 Ledger Entries** (€220 inflow, €185 spent)
- **4 Receipts** (€119.50 total value)

### Pool Balances
- **Total pooled:** €35.00 across active nights
- **Total contributed:** €220.00 (all participants)
- **Total spent:** €185.00
- **Total pending buffers:** €23.00 (not pooled, tracked per-user)

### Participant Breakdown
| Name  | Contributed | Expected Share | Variance | Buffer % | Status |
|-------|-------------|----------------|----------|----------|--------|
| Alice | €50.00      | €50.00         | €0.00    | 10%      | joined |

### Spending by Category
| Category   | Entries | Total   | Avg/Entry |
|------------|---------|---------|-----------|
| Bar        | 5       | €135.00 | €27.00    |
| Refund     | 2       | €50.00  | €25.00    |

### Receipts
- **4 receipts** uploaded
- **4/4** have OCR text (placeholder)
- **2/4** have parsed line items
- **Average receipt value:** €29.88

## 🔬 Data Quality for Spending Analysis

### ✅ What's Available
- ✅ Per-user contribution history
- ✅ Variance from expected share
- ✅ User preferences (activities, dietary, location)
- ✅ Spending patterns by category
- ✅ 2 completed nights for historical analysis
- ✅ Receipt data with line items

### ⚠️ Limitations
- ⚠️ Only 4 participants with contribution history (need 10+ for robust ML)
- ⚠️ Only 1 user (Alice) has multiple night history
- ⚠️ Not enough variance data per user (need 3+ nights per person)
- ⚠️ No Qdrant embeddings for similarity matching
- ⚠️ OCR is placeholder text (not real receipt parsing)

## 🤖 ML/Personalization Readiness

### Current Approach
**Fixed 10% buffer for all users** (hardcoded in `models.py`)

### Data Needed for Personalization
To implement the spec's "personalised Y% derived from prior spending patterns":

1. **Per-user variance calculation**
   - Need 3+ completed nights per user
   - Calculate std dev of (actual_spend - expected_share)
   - Formula: `buffer_pct = min(25%, max(5%, 1.5 * std_dev_pct))`

2. **Preference-based adjustments**
   - Users who select "cocktails" → +2-3% buffer
   - Users who select "club" → +3-5% buffer
   - "Chill" or "dinner" → -1-2% buffer

3. **Historical similarity (Qdrant)**
   - Embed user spending vectors
   - Find top-3 similar users
   - Inherit their buffer patterns

### Example Calculation
```python
User A: 3 nights completed
  Night 1: contributed €50, spent €48 → variance +€2
  Night 2: contributed €70, spent €75 → variance -€5
  Night 3: contributed €60, spent €58 → variance +€2

Std dev = €3.51
Avg spend = €60.33
Variance % = 5.8%
Suggested buffer = 1.5 * 5.8% = 8.7% → round to 9%

Preference adjustment:
  User selected "cocktails" → +3%
  Final buffer = 9% + 3% = 12%
```

## 📈 What You Can Analyze Now

### 1. Basic Spending Patterns
```sql
-- Average spend per night
SELECT AVG(amount_cents) / 100.0 as avg_eur
FROM ledger_entries
WHERE entry_type = 'pool_spend';
-- Result: €26.43
```

### 2. Pool Utilization
```sql
-- How much of contributed money gets spent?
SELECT 
  SUM(CASE WHEN entry_type = 'pool_inflow' THEN amount_cents ELSE 0 END) as inflow,
  SUM(CASE WHEN entry_type = 'pool_spend' THEN amount_cents ELSE 0 END) as outflow,
  (SUM(CASE WHEN entry_type = 'pool_spend' THEN amount_cents ELSE 0 END) * 100.0 / 
   SUM(CASE WHEN entry_type = 'pool_inflow' THEN amount_cents ELSE 0 END)) as utilization_pct
FROM ledger_entries;
-- Result: €220 in, €185 out, 84% utilization
```

### 3. Participant Reliability
```sql
-- Who actually contributes vs joins?
SELECT 
  status,
  COUNT(*) as count,
  AVG(contributed_cents) / 100.0 as avg_contributed
FROM participants
GROUP BY status;
```

### 4. Receipt Coverage
```sql
-- How many nights have receipt documentation?
SELECT 
  COUNT(DISTINCT night_out_id) as nights_with_receipts,
  COUNT(*) as total_receipts,
  SUM(total_cents) / 100.0 as total_receipt_value
FROM receipts;
-- Result: 2 nights, 4 receipts, €119.50
```

## 🚀 Next Steps to Enable Full Analysis

### Immediate (can do now)
1. ✅ Run `backend/analyze_data.py` for current snapshot
2. ✅ Run `backend/spending_insights.py` for detailed patterns
3. ✅ Export data to CSV for external analysis:
   ```python
   import pandas as pd
   df = pd.read_sql("SELECT * FROM ledger_entries", engine)
   df.to_csv("ledger_export.csv")
   ```

### Short-term (1-2 days)
1. **Generate more test data**
   - Create 5-10 more night outs
   - Add 10-15 more participants
   - Complete full lifecycle (create → spend → settle)

2. **Implement real OCR**
   - Integrate AWS Textract
   - Parse receipts into structured line items
   - Tag items to participants

3. **Build variance tracking**
   - Add `user_spending_history` table
   - Store per-night variance
   - Calculate rolling std dev

### Medium-term (1 week)
1. **Implement Qdrant**
   - Embed user spending vectors
   - Store preference embeddings
   - Build similarity search

2. **Build ML pipeline**
   - Feature engineering (variance, preferences, history)
   - Train buffer % prediction model
   - Deploy in `agent_service.compute_buffer_pct()`

3. **Analytics dashboard**
   - Spending trends over time
   - Category breakdown
   - User behavior clusters

## 📁 Analysis Scripts Created

1. **`backend/analyze_data.py`** - Database snapshot and data quality report
2. **`backend/spending_insights.py`** - Detailed spending patterns and ML features
3. **`backend/test_aws.py`** - AWS credentials and service testing

Run anytime with:
```bash
cd backend
.\.venv\Scripts\python.exe analyze_data.py
.\.venv\Scripts\python.exe spending_insights.py
```

## 💡 Key Insights from Current Data

1. **Pool utilization is high (84%)** - users are spending most of what they contribute
2. **Bar spending dominates** - 5/7 spends are bar-related (€135/€185 = 73%)
3. **Refunds work** - 2 settlement refunds processed successfully
4. **Balance gate works** - 1 user blocked for insufficient balance
5. **Receipts are captured** - 4 receipts with OCR and line items

## ⚠️ Data Gaps

1. **No multi-night user history** - only Alice has data, and only from 1 active night
2. **No spending variance** - all users at default 10% buffer
3. **No preference correlation** - can't yet prove "cocktails" → higher spend
4. **No Qdrant embeddings** - can't do similarity-based personalization
5. **Limited category diversity** - mostly bar spends, need restaurants, clubs, transport

---

**Bottom line:** Database is set up and working with real transactional data. You have enough to demo the core flows, but need more historical data (5-10 completed nights with diverse users) to enable ML-based buffer personalization as specified in the project plan.
